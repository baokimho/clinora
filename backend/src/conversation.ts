import { raw, Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import revisions from './lesson-revisions.json' with { type: 'json' }
import { isConversationText, maxRecordingBytes, type ConversationReply, type ConversationTurn } from './conversation-contract.js'
import { deliveryConversation as scenario } from './delivery-conversation.js'
import { generateFinnishReplyAudio, transcribeFinnishRecording } from './openai-conversation-audio.js'
import { ConversationProviderError, generateOpenAiTurn, type GenerateCourierTurn } from './openai-conversation.js'

const recordingFormats = new Map([
  ['audio/webm', 'webm'],
  ['audio/mp4', 'mp4'],
  ['audio/ogg', 'ogg'],
  ['audio/wav', 'wav'],
  ['audio/mpeg', 'mp3'],
])

export function conversationRoutes(generate: GenerateCourierTurn = generateOpenAiTurn) {
  const router = Router()
  const limit = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many conversation requests. Wait a few minutes and retry.' },
  })

  router.post('/transcribe', limit, raw({
    type: [...recordingFormats.keys()], limit: maxRecordingBytes, inflate: false,
  }), async (req, res) => {
    const mime = req.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() ?? ''
    const extension = recordingFormats.get(mime)
    if (!extension) {
      res.status(415).json({ error: 'This recording format is unsupported. You can type your reply.' })
      return
    }
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({ error: 'The recording was empty. Record again or type your reply.' })
      return
    }

    const disconnect = new AbortController()
    const timeout = AbortSignal.timeout(12000)
    const signal = AbortSignal.any([disconnect.signal, timeout])
    const abort = () => disconnect.abort()
    res.once('close', abort)
    try {
      const recording = new Blob([new Uint8Array(req.body)], { type: mime })
      const text = await transcribeFinnishRecording(recording, `reply.${extension}`, signal)
      if (signal.aborted) throw signal.reason
      res.json({ text })
    } catch (error) {
      if (disconnect.signal.aborted) return
      if (timeout.aborted) {
        res.status(504).json({ error: 'Transcription took too long. Try again or type your reply.' })
      } else if (error instanceof ConversationProviderError) {
        res.status(error.status).json({ error: error.message })
      } else {
        res.status(502).json({ error: 'Could not transcribe the recording. Try again or type your reply.' })
      }
    } finally {
      res.off('close', abort)
    }
  })

  router.post('/', limit, async (req, res) => {
    const body: { activityId?: unknown; turns?: unknown; voice?: unknown } | undefined = req.body
    if (body?.activityId !== scenario.id || !Object.hasOwn(revisions, scenario.id)) {
      res.status(400).json({ error: 'Choose a registered conversation activity.' })
      return
    }
    const turns = body.turns
    if (!Array.isArray(turns) || turns.length === 0 || turns.length % 2 !== 1
      || turns.length > 2 * scenario.maxLearnerTurns - 1
      || turns.some((turn, index) => turn?.role !== (index % 2 === 0 ? 'learner' : 'courier')
        || !isConversationText(turn.text, scenario.maxMessageLength))) {
      res.status(400).json({ error: 'Send a short message within the conversation turn limit.' })
      return
    }

    const history: ConversationTurn[] = [
      { role: 'courier', text: scenario.opening.finnish },
      ...turns.map(({ role, text }) => ({ role, text: text.trim() })),
    ]
    const disconnect = new AbortController()
    const timeout = AbortSignal.timeout(12000)
    const signal = AbortSignal.any([disconnect.signal, timeout])
    const abort = () => disconnect.abort()
    res.once('close', abort)
    try {
      const result = await generate(history, signal)
      if (signal.aborted) throw signal.reason
      if (typeof result !== 'object' || result === null || Object.keys(result).length !== 3
        || !('reply' in result) || !isConversationText(result.reply, scenario.maxMessageLength)
        || !('agreedAtEntrance' in result) || typeof result.agreedAtEntrance !== 'boolean'
        || !('learnerComingDown' in result) || typeof result.learnerComingDown !== 'boolean') {
        throw new ConversationProviderError(502, 'The courier sent an unreadable reply. Try again.')
      }
      const reply: ConversationReply = {
        reply: result.reply.trim(),
        objectiveStatus: result.agreedAtEntrance && result.learnerComingDown ? 'completed' : 'in_progress',
      }
      if (body.voice === true) {
        const audioSignal = AbortSignal.any([disconnect.signal, AbortSignal.timeout(12000)])
        const audio = await generateFinnishReplyAudio(reply.reply, audioSignal).catch(() => undefined)
        if (audio && !audioSignal.aborted) reply.audio = audio
      }
      if (!disconnect.signal.aborted) res.json(reply)
    } catch (error) {
      if (disconnect.signal.aborted) return
      if (timeout.aborted) {
        res.status(504).json({ error: 'The courier took too long to reply. Try again.' })
      } else if (error instanceof ConversationProviderError) {
        res.status(error.status).json({ error: error.message })
      } else {
        res.status(502).json({ error: 'The courier could not reply. Try again.' })
      }
    } finally {
      res.off('close', abort)
    }
  })

  return router
}
