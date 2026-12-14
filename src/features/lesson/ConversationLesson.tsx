import { useEffect, useRef, useState } from 'react'
import { isConversationText, type ConversationReply, type ConversationTurn } from '../../../backend/src/delivery-conversation'
import type { ConversationActivity } from '../../content/delivery-topic'

const replyError = 'Could not get a reply from the courier. Try again.'

export function ConversationLesson({ activity, onComplete }: {
  activity: ConversationActivity
  onComplete: () => void
}) {
  const [turns, setTurns] = useState<ConversationTurn[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [hint, setHint] = useState(false)
  const [complete, setComplete] = useState(false)
  const request = useRef<AbortController | null>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const composer = useRef<HTMLInputElement>(null)
  const recap = useRef<HTMLHeadingElement>(null)
  const restartFocus = useRef(false)
  const limitReached = turns.length / 2 >= activity.maxLearnerTurns

  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [turns, pending])
  useEffect(() => {
    if (complete) recap.current?.focus()
    else if (restartFocus.current || (turns.length > 0 && !pending && document.activeElement === document.body)) {
      composer.current?.focus()
      restartFocus.current = false
    }
  }, [complete, pending, turns])

  async function send(text: string) {
    const message = text.trim()
    if (request.current || limitReached || complete || !isConversationText(message)) return
    const controller = new AbortController()
    request.current = controller
    const nextTurns: ConversationTurn[] = [...turns, { role: 'learner', text: message }]
    setPending(message)
    setDraft('')
    setError('')
    try {
      const response = await fetch('/api/conversation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activityId: activity.id, turns: nextTurns }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        referrerPolicy: 'strict-origin',
      })
      const result: Partial<ConversationReply> & { error?: string } = await response.json()
      if (request.current !== controller || controller.signal.aborted) return
      if (!response.ok) {
        setError(typeof result?.error === 'string' ? result.error : replyError)
        return
      }
      if (!isConversationText(result?.reply)
        || (result.objectiveStatus !== 'completed' && result.objectiveStatus !== 'in_progress')) {
        setError(replyError)
        return
      }
      setTurns([...nextTurns, { role: 'courier', text: result.reply }])
      setPending(null)
      if (result.objectiveStatus === 'completed') {
        setComplete(true)
        onComplete()
      }
    } catch {
      if (request.current === controller && !controller.signal.aborted) setError(replyError)
    } finally {
      if (request.current === controller) request.current = null
    }
  }

  function restart() {
    request.current?.abort()
    request.current = null
    restartFocus.current = true
    setTurns([])
    setDraft('')
    setPending(null)
    setError('')
    setHint(false)
    setComplete(false)
  }

  const visibleTurns: ConversationTurn[] = [
    { role: 'courier', text: activity.opening.finnish },
    ...turns,
    ...(pending === null ? [] : [{ role: 'learner' as const, text: pending }]),
  ]

  return (
    <div className="lesson">
      <div className="chat-transcript" role="log" aria-label="Conversation transcript" tabIndex={0} ref={transcript}>
        <ol className="conversation" role="list">
          {visibleTurns.map(({ role, text }, index) => (
            <li key={index} className={role === 'courier' ? 'chat-courier' : 'learner-message'}>
              <p className="speaker">{role === 'courier' ? 'Courier' : 'You'}</p>
              <p lang="fi">{text}</p>
            </li>
          ))}
        </ol>
      </div>
      {complete ? (
        <section className="review-card" aria-labelledby="conversation-recap">
          <div className="feedback success">
            <h2 id="conversation-recap" ref={recap} tabIndex={-1}>You agreed to meet</h2>
            <p><strong>{activity.meetingPoint.label}</strong></p>
          </div>
          <div>
            <p className="finnish" lang="fi">{activity.hint.finnish}</p>
            <p className="translation">{activity.hint.english}</p>
          </div>
          <a className="primary app-action" href="#/progress">View progress</a>
        </section>
      ) : limitReached ? (
        <p className="feedback correction" role="status">Practice turn limit reached. Start over to try again.</p>
      ) : (
        <div className="review-card">
          <button type="button" className="quiet chat-hint" aria-expanded={hint} aria-controls="conversation-hint"
            onClick={() => setHint(!hint)}>{hint ? 'Hide hint' : 'Get a hint'}</button>
          <div id="conversation-hint" hidden={!hint}>
            <p className="finnish" lang="fi">{activity.hint.finnish}</p>
            <p className="translation">{activity.hint.english}</p>
          </div>
          <form className="chat-composer" onSubmit={event => {
            event.preventDefault()
            if (!pending) void send(draft)
          }}>
            <label htmlFor="conversation-reply">Your reply</label>
            <div>
              <input id="conversation-reply" ref={composer} value={draft} readOnly={pending !== null}
                onChange={event => setDraft(event.target.value)} maxLength={activity.maxMessageLength}
                autoComplete="off" enterKeyHint="send" lang="fi" aria-describedby="chat-privacy" />
              <button className="primary" type="submit" disabled={pending !== null || !isConversationText(draft.trim())}>Send</button>
            </div>
          </form>
          <p id="chat-privacy" className="voice-label">OpenAI processes your practice messages. Avoid including personal information.</p>
          {error ? (
            <>
              <p className="feedback correction" role="alert">{error}</p>
              <button type="button" className="secondary" onClick={() => { if (pending) void send(pending) }}>Retry</button>
            </>
          ) : <p role="status" className={pending ? 'translation' : 'visually-hidden'}>{pending && 'Waiting for the courier…'}</p>}
        </div>
      )}
      <button type="button" className="quiet chat-hint" onClick={restart}>Start over</button>
    </div>
  )
}
