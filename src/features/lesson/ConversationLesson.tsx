import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isConversationText, maxEncodedReplyAudioLength, type ConversationReply, type ConversationTurn } from '../../../backend/src/conversation-contract'
import type { ConversationActivity, ConversationVoice } from '../../content/delivery-topic'
import type { AudioClip } from '../../content/scenario.types'
import { ConversationComposer } from './ConversationComposer'
import { PlaybackControls } from './PlaybackControls'
import { useLessonAudio } from './useLessonAudio'
import { useMicrophoneRecording } from './useMicrophoneRecording'
import { PhraseText, VoiceMessage } from './VoiceMessage'

type Reply = { text: string; audio?: AudioClip }
type Exchange = { learner: Reply; character?: Reply }

const replyFailure = 'Could not get a reply. Try again.'

function releaseClips(urls: Set<string>) {
  for (const url of urls) URL.revokeObjectURL(url)
  urls.clear()
}

export function ConversationLesson({ activity, onComplete, voice }: {
  activity: ConversationActivity
  onComplete: () => void
  voice?: ConversationVoice
}) {
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const [replyError, setReplyError] = useState('')
  const [hintAfter, setHintAfter] = useState<number | null>(null)
  const [complete, setComplete] = useState(false)
  const [openingReady, setOpeningReady] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const audio = useLessonAudio((clip, outcome) => {
    if (outcome === 'ended' && clip.path === voice?.openingAudio.path) setOpeningReady(true)
  })
  const microphone = useMicrophoneRecording(voice ? 20_000 : undefined)
  const micBusy = ['requesting', 'recording', 'stopping'].includes(microphone.state.phase)
  const activeRequest = useRef<AbortController | null>(null)
  const clips = useRef(new Set<string>())
  const transcript = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  const composer = useRef<HTMLInputElement>(null)
  const recap = useRef<HTMLHeadingElement>(null)
  const openingTitle = useRef<HTMLHeadingElement>(null)
  const modelTitle = useRef<HTMLHeadingElement>(null)
  const focusModel = useRef(false)
  const last = exchanges.at(-1)
  const pending = Boolean(last && !last.character)
  const limitReached = exchanges.length >= activity.maxLearnerTurns && !pending
  const partner = activity.speaker.toLowerCase()

  useEffect(() => {
    const ownedClips = clips.current
    return () => {
      activeRequest.current?.abort()
      activeRequest.current = null
      releaseClips(ownedClips)
    }
  }, [])

  useLayoutEffect(() => {
    const log = transcript.current
    if (log && following.current) log.scrollTop = log.scrollHeight
  }, [exchanges, hintAfter, openingReady, complete, replyError])

  useEffect(() => {
    if (complete && following.current) recap.current?.focus({ preventScroll: Boolean(voice) })
    else if (!pending && exchanges.length > 0 && document.activeElement === document.body && following.current) {
      composer.current?.focus({ preventScroll: true })
    }
  }, [complete, exchanges, pending, voice])

  useEffect(() => {
    if (attempt > 0) (composer.current ?? openingTitle.current)?.focus()
  }, [attempt])

  useEffect(() => {
    if (openingReady && focusModel.current) {
      modelTitle.current?.focus({ preventScroll: true })
      focusModel.current = false
    }
  }, [openingReady])

  function keepClip(blob: Blob, generated = false): AudioClip {
    const path = URL.createObjectURL(blob)
    clips.current.add(path)
    return { path, demo: generated, generated }
  }

  function replyAudio(data: unknown) {
    if (!voice || typeof data !== 'string' || data.length > maxEncodedReplyAudioLength) return
    try {
      const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0))
      return keepClip(new Blob([bytes], { type: 'audio/wav' }), true)
    } catch {
      return undefined
    }
  }

  async function requestReply(queued: Exchange[]) {
    const latest = queued.at(-1)
    if (!latest || latest.character || activeRequest.current) return
    const controller = new AbortController()
    activeRequest.current = controller
    setExchanges(queued)
    setReplyError('')
    const turns = queued.flatMap(({ learner, character }): ConversationTurn[] => {
      const sent: ConversationTurn = { role: 'learner', text: learner.text }
      return character ? [sent, { role: 'courier', text: character.text }] : [sent]
    })
    try {
      const response = await fetch('/api/conversation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activityId: activity.id, turns, voice: voice ? true : undefined }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(voice ? 28000 : 15000)]),
        referrerPolicy: 'strict-origin',
      })
      const result: (Partial<ConversationReply> & { error?: string }) | null = await response.json()
      if (activeRequest.current !== controller || controller.signal.aborted) return
      if (!response.ok || !isConversationText(result?.reply, activity.maxMessageLength)
        || (result.objectiveStatus !== 'completed' && result.objectiveStatus !== 'in_progress')) {
        setReplyError(typeof result?.error === 'string' ? result.error : replyFailure)
        return
      }
      const character = { text: result.reply, audio: replyAudio(result.audio) }
      setExchanges([...queued.slice(0, -1), { ...latest, character }])
      if (result.objectiveStatus === 'completed') {
        setComplete(true)
        onComplete()
      }
    } catch {
      if (activeRequest.current === controller && !controller.signal.aborted) setReplyError(replyFailure)
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null
    }
  }

  function send(text: string, recording?: Blob) {
    if (activeRequest.current || pending || limitReached || complete) return false
    const learner = { text, audio: recording ? keepClip(recording) : undefined }
    void requestReply([...exchanges, { learner }])
    return true
  }

  function restart() {
    activeRequest.current?.abort()
    activeRequest.current = null
    audio.stop()
    microphone.clear()
    releaseClips(clips.current)
    following.current = true
    setExchanges([])
    setReplyError('')
    setHintAfter(null)
    setComplete(false)
    setOpeningReady(false)
    setAttempt(value => value + 1)
  }

  const recapCard = (
    <section className="review-card" aria-labelledby="conversation-recap">
      <div className="feedback success">
        <h2 id="conversation-recap" ref={recap} tabIndex={-1}>{activity.recap.title}</h2>
        <p><strong>{activity.recap.detail}</strong></p>
      </div>
      <PhraseText phrase={activity.hint} />
      <a className="primary app-action" href="#/progress">View progress</a>
    </section>
  )
  const hintCard = (
    <>
      <p className="speaker">Hint</p>
      <PhraseText phrase={activity.hint} />
    </>
  )
  const showHint = (
    <button type="button" className="quiet chat-hint" aria-expanded={hintAfter !== null}
      onClick={() => setHintAfter(hintAfter === null ? exchanges.length - Number(pending) : null)}>
      {hintAfter === null ? 'Get a hint' : 'Hide hint'}
    </button>
  )

  return (
    <div className={voice ? 'lesson voice-inbox' : 'lesson'}>
      <div className="chat-transcript" role="log" aria-label="Conversation transcript" tabIndex={0}
        ref={transcript} onScroll={({ currentTarget: log }) => {
          following.current = log.scrollHeight - log.clientHeight - log.scrollTop <= 24
        }}>
        <ol className="conversation" role="list">
          {voice
            ? <VoiceMessage line={{ ...activity.opening, speaker: activity.speaker, audio: voice.openingAudio }}
                audio={audio} titleRef={openingTitle} disabled={micBusy} />
            : <li className="chat-courier">
              <p className="speaker">{activity.speaker}</p>
              <p lang="fi">{activity.opening.finnish}</p>
            </li>}
          {voice && openingReady && (
            <li className="learner-message inbox-model">
              <h2 ref={modelTitle} tabIndex={-1}>Model reply</h2>
              <PlaybackControls clip={voice.model.audio} audio={audio} playLabel="Play model" disabled={micBusy} />
              <PhraseText phrase={voice.model} />
            </li>
          )}
          {voice && hintAfter === 0 && <li className="learner-message inbox-model">{hintCard}</li>}
          {exchanges.map(({ learner, character }, index) => (
            <Fragment key={index}>
              <li className="learner-message">
                <p className="speaker">You</p>
                {learner.audio && <PlaybackControls clip={learner.audio} audio={audio} playLabel="Play recording" disabled={micBusy} />}
                <p lang="fi">{learner.text}</p>
                {learner.audio && voice && index === 0 && (
                  <div className="recording-comparison">
                    <PlaybackControls clip={voice.model.audio} audio={audio} playLabel="Compare with the model" disabled={micBusy} />
                  </div>
                )}
                {!character && (replyError ? (
                  <div className="reply-error">
                    <p className="feedback correction" role="alert">{replyError}</p>
                    <button type="button" className="secondary" onClick={() => void requestReply(exchanges)}>Retry</button>
                  </div>
                ) : <p className="voice-label" role="status">Waiting for the {partner}…</p>)}
              </li>
              {character && (voice
                ? <VoiceMessage line={{ speaker: activity.speaker, finnish: character.text, audio: character.audio }}
                  audio={audio} disabled={micBusy} unavailable />
                : <li className="chat-courier">
                  <p className="speaker">{activity.speaker}</p>
                  <p lang="fi">{character.text}</p>
                </li>)}
              {voice && hintAfter === index + 1 && character && <li className="learner-message inbox-model">{hintCard}</li>}
            </Fragment>
          ))}
          {voice && complete && <li className="inbox-recap">{recapCard}</li>}
        </ol>
      </div>
      {complete ? !voice && recapCard : limitReached ? (
        <p className="feedback correction" role="status">Practice turn limit reached. Start over to try again.</p>
      ) : voice && !openingReady ? (
        <div className="voice-composer">
          <button type="button" className="secondary" onClick={() => {
            audio.stop()
            focusModel.current = true
            setOpeningReady(true)
          }}>Read and continue</button>
        </div>
      ) : (
        <ConversationComposer key={attempt} input={composer} audio={audio} microphone={microphone}
          micBusy={micBusy} voice={Boolean(voice)} pending={pending} maxLength={activity.maxMessageLength}
          onSend={send} hint={<>{showHint}{!voice && hintAfter !== null && <div>{hintCard}</div>}</>} />
      )}
      <button type="button" className="quiet chat-hint inbox-restart" onClick={restart}>Start over</button>
    </div>
  )
}
