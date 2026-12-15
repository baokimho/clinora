import { useEffect, useRef, useState } from 'react'
import { isConversationText, type ConversationReply, type ConversationTurn } from '../../../backend/src/delivery-conversation'
import type { ConversationActivity, SpokenTurn } from '../../content/delivery-topic'
import type { RecordedLine } from '../../content/scenario.types'
import { SpeakingPractice } from './ListenAndSpeakLesson'
import { useLessonAudio } from './useLessonAudio'
import { useMicrophoneRecording } from './useMicrophoneRecording'
import { VoiceMessage } from './VoiceMessage'

const replyError = 'Could not get a reply from the courier. Try again.'

export function ConversationLesson({ activity, onComplete, practice }: {
  activity: ConversationActivity
  onComplete: () => void
  practice?: { opening: RecordedLine; turns: readonly SpokenTurn[] }
}) {
  const [turns, setTurns] = useState<ConversationTurn[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [hint, setHint] = useState(false)
  const [complete, setComplete] = useState(false)
  const [heardOpening, setHeardOpening] = useState(false)
  const [practisedAt, setPractisedAt] = useState<number | null>(null)
  const [selfReviewed, setSelfReviewed] = useState(false)
  const audio = useLessonAudio(clip => {
    if (clip.path === practice?.opening.audio.path) setHeardOpening(true)
  })
  const microphone = useMicrophoneRecording()
  const micBusy = ['requesting', 'recording', 'stopping'].includes(microphone.state.phase)
  const request = useRef<AbortController | null>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const composer = useRef<HTMLInputElement>(null)
  const recap = useRef<HTMLHeadingElement>(null)
  const openingTitle = useRef<HTMLHeadingElement>(null)
  const restartFocus = useRef(false)
  const limitReached = turns.length / 2 >= activity.maxLearnerTurns
  const replyIndex = turns.length / 2
  const speakingTurn = practisedAt !== replyIndex
    ? practice?.turns.find(turn => turn.afterReplies === replyIndex)
    : undefined
  const model = replyIndex > 0 || heardOpening ? speakingTurn?.model : undefined

  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => { openingTitle.current?.focus() }, [])
  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [turns, pending])
  useEffect(() => {
    if (complete) recap.current?.focus()
    else if (restartFocus.current || (turns.length > 0 && !pending && document.activeElement === document.body)) {
      const target = composer.current ?? openingTitle.current
      target?.focus()
      restartFocus.current = false
    }
  }, [complete, pending, turns, practisedAt])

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
    setHeardOpening(false)
    setPractisedAt(null)
    setSelfReviewed(false)
    audio.stop()
    microphone.clear()
  }

  const visibleTurns: ConversationTurn[] = [
    ...(practice ? [] : [{ role: 'courier' as const, text: activity.opening.finnish }]),
    ...turns,
    ...(pending === null ? [] : [{ role: 'learner' as const, text: pending }]),
  ]

  return (
    <div className="lesson">
      <div className="chat-transcript" role="log" aria-label="Conversation transcript" tabIndex={0} ref={transcript}>
        <ol className="conversation" role="list">
          {practice && (
            <VoiceMessage line={practice.opening} audio={audio} titleRef={openingTitle} disabled={micBusy} />
          )}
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
          {practice && (
            <p className="translation">{selfReviewed ? 'Speaking practice self-reviewed.' : 'Speaking practice skipped.'}
              {' '}The conversation result is based on your typed replies.</p>
          )}
          <a className="primary app-action" href="#/progress">View progress</a>
        </section>
      ) : limitReached ? (
        <p className="feedback correction" role="status">Practice turn limit reached. Start over to try again.</p>
      ) : model ? (
        <SpeakingPractice key={replyIndex} model={model} microphone={microphone} audio={audio}
          onFinish={() => {
            setSelfReviewed(true)
            restartFocus.current = true
            setPractisedAt(replyIndex)
          }}
          onSkip={() => {
            restartFocus.current = true
            setPractisedAt(replyIndex)
          }} />
      ) : speakingTurn ? (
        <button type="button" className="secondary" onClick={() => {
          audio.stop()
          setHeardOpening(true)
        }}>Read and continue</button>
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
