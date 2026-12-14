import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import revisions from './lesson-revisions.json' with { type: 'json' }
import { deliveryConversation as scenario, isConversationText, type ConversationReply, type ConversationTurn } from './delivery-conversation.js'
import { ConversationProviderError, generateOpenAiTurn, type GenerateCourierTurn } from './openai-conversation.js'

export function conversationRoutes(generate: GenerateCourierTurn = generateOpenAiTurn) {
  const router = Router()
  const limit = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many conversation requests. Wait a few minutes and retry.' },
  })

  router.post('/', limit, async (req, res) => {
    const body: { activityId?: unknown; turns?: unknown } | undefined = req.body
    if (body?.activityId !== scenario.id || !Object.hasOwn(revisions, scenario.id)) {
      res.status(400).json({ error: 'Choose a registered conversation activity.' })
      return
    }
    const turns = body.turns
    if (!Array.isArray(turns) || turns.length === 0 || turns.length % 2 !== 1
      || turns.length > 2 * scenario.maxLearnerTurns - 1
      || turns.some((turn, index) => turn?.role !== (index % 2 === 0 ? 'learner' : 'courier')
        || !isConversationText(turn.text))) {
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
        || !('reply' in result) || !isConversationText(result.reply)
        || !('agreedAtEntrance' in result) || typeof result.agreedAtEntrance !== 'boolean'
        || !('learnerComingDown' in result) || typeof result.learnerComingDown !== 'boolean') {
        throw new ConversationProviderError(502, 'The courier sent an unreadable reply. Try again.')
      }
      const reply: ConversationReply = {
        reply: result.reply.trim(),
        objectiveStatus: result.agreedAtEntrance && result.learnerComingDown ? 'completed' : 'in_progress',
      }
      res.json(reply)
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
