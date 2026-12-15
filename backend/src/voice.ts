import { Router, text } from 'express'
import { rateLimit } from 'express-rate-limit'

const sdpType = 'application/sdp'
const maxSdpBytes = 32 * 1024
const instructions = [
  'You are a friendly speaking partner for a learner of Finnish at level A1–A2.',
  'Speak Finnish and follow the topic the learner brings up. Remember earlier turns in this call.',
  'Use everyday words and short sentences. Give one or two short sentences per reply.',
  'Ask an easy follow-up when it fits. If you did not understand, ask for clarification in simple Finnish.',
].join(' ')

function isAudioSdp(value: unknown): value is string {
  return typeof value === 'string' && Buffer.byteLength(value) <= maxSdpBytes
    && /^v=0\r?\n/.test(value) && /^m=audio [1-9]\d* [^\r\n]+/m.test(value)
}

export function voiceRoutes(request: typeof fetch = fetch, timeoutMs = 12000) {
  const router = Router()
  const limit = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many calls started. Wait a few minutes and retry.' },
  })

  router.post('/session', limit, text({ type: sdpType, limit: maxSdpBytes, inflate: false }), async (req, res) => {
    if (req.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== sdpType) {
      res.status(415).json({ error: 'The call requires an SDP offer.' })
      return
    }
    if (!isAudioSdp(req.body)) {
      res.status(400).json({ error: 'The call offer is invalid. Try again.' })
      return
    }
    const key = process.env.OPENAI_API_KEY?.trim()
    if (!key) {
      res.status(503).json({ error: 'Talk with AI is not configured on this server. Try again later.' })
      return
    }

    const turnDetection = process.env.OPENAI_REALTIME_VAD === 'server_vad'
      ? { type: 'server_vad', silence_duration_ms: 1000 }
      : { type: 'semantic_vad', eagerness: 'low' }
    const form = new FormData()
    form.set('sdp', req.body)
    form.set('session', JSON.stringify({
      type: 'realtime',
      model: process.env.OPENAI_REALTIME_MODEL?.trim() || 'gpt-realtime-2.1',
      instructions,
      output_modalities: ['audio'],
      audio: {
        input: { turn_detection: { ...turnDetection, create_response: true, interrupt_response: true } },
        output: { voice: process.env.OPENAI_REALTIME_VOICE?.trim() || 'marin' },
      },
    }))

    const disconnect = new AbortController()
    const timeout = AbortSignal.timeout(timeoutMs)
    const signal = AbortSignal.any([disconnect.signal, timeout])
    const abort = () => disconnect.abort()
    res.once('close', abort)
    try {
      const result = await request('https://api.openai.com/v1/realtime/calls', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}` },
        body: form, signal,
      })
      signal.throwIfAborted()
      if (!result.ok) {
        void result.body?.cancel().catch(() => {})
        console.warn('Realtime call setup failed', result.status)
        if (result.status === 429) {
          res.status(429).json({ error: 'The voice service is busy. Wait a moment and retry.' })
        } else {
          res.status(502).json({ error: 'The voice service could not start the call. Try again.' })
        }
        return
      }
      const answer = await result.text()
      signal.throwIfAborted()
      if (!isAudioSdp(answer)) {
        console.warn('Realtime call setup returned invalid SDP')
        res.status(502).json({ error: 'The voice service sent an invalid answer. Try again.' })
        return
      }
      res.type(sdpType).send(answer)
    } catch {
      if (disconnect.signal.aborted) return
      console.warn('Realtime call setup failed', timeout.aborted ? 'timeout' : 'network')
      if (timeout.aborted) {
        res.status(504).json({ error: 'Starting the call took too long. Try again.' })
      } else {
        res.status(502).json({ error: 'Could not reach the voice service. Try again.' })
      }
    } finally {
      res.off('close', abort)
    }
  })

  return router
}
