import { useEffect, useRef, useState } from 'react'
import type { ListenAndSpeakActivity } from '../../content/delivery-topic'
import { PlaybackControls } from './PlaybackControls'
import { useLessonAudio } from './useLessonAudio'
import { useMicrophoneRecording } from './useMicrophoneRecording'

export function ListenAndSpeakLesson({ activity, onComplete, onStep }: {
  activity: ListenAndSpeakActivity
  onComplete: () => void
  onStep: (step: { current: number; total: number }) => void
}) {
  const { model } = activity
  const audio = useLessonAudio()
  const { state, start, stop, clear } = useMicrophoneRecording()
  const [verifiedUrl, setVerifiedUrl] = useState<string | null>(null)
  const [finished, setFinished] = useState(false)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const url = state.phase === 'ready' ? state.url : null
  const recordingPlayback = url && audio.clip?.path === url ? audio.status : null
  const waiting = state.phase === 'requesting' || state.phase === 'stopping'
  const recording = state.phase === 'recording'
  const canFinish = url !== null && url === verifiedUrl && recordingPlayback !== 'error'
  const step = finished ? 3 : state.phase === 'idle' ? 1 : 2
  const statusText = state.phase === 'requesting' ? 'Waiting for microphone permission…'
    : recording ? 'Recording…'
    : state.phase === 'stopping' ? 'Finishing recording…'
    : recordingPlayback === 'error' ? 'Try playing it again or make a new recording.'
    : url && !canFinish ? 'Play your recording before finishing.' : ''

  useEffect(() => { onStep({ current: step, total: 3 }) }, [onStep, step])
  useEffect(() => {
    if (recordingPlayback === 'playing' || recordingPlayback === 'ended') setVerifiedUrl(url)
    if (recordingPlayback === 'error') setVerifiedUrl(null)
  }, [recordingPlayback, url])
  useEffect(() => { if (finished) resultHeading.current?.focus() }, [finished])

  function recordOrStop() {
    if (waiting) return
    if (recording) {
      stop()
    } else {
      audio.stop()
      setVerifiedUrl(null)
      void start()
    }
  }

  function finish() {
    if (!canFinish) return
    audio.stop()
    clear()
    setFinished(true)
    onComplete()
  }

  if (finished) {
    return (
      <section className="review-card" aria-labelledby="speaking-result">
        <div className="feedback success">
          <h2 id="speaking-result" ref={resultHeading} tabIndex={-1}>Speaking practice complete</h2>
        </div>
        <a className="primary app-action" href="#/conversation">Continue to Conversation</a>
      </section>
    )
  }

  return (
    <div className="warmup-card">
      <section className="example" aria-labelledby="model-heading">
        <h2 id="model-heading">Listen to the model</h2>
        <p className="finnish" lang="fi">{model.finnish}</p>
        <p className="translation">{model.english}</p>
        <PlaybackControls clip={model.audio} audio={audio} playLabel="Play model" disabled={waiting || recording} />
      </section>
      <section className="practice speaking-practice" aria-labelledby="record-heading">
        <h2 id="record-heading">Say it aloud</h2>
        {state.phase === 'error' && <p className="feedback correction" role="alert">{state.message}</p>}
        <p role="status" className={statusText ? 'translation' : 'visually-hidden'}>{statusText}</p>
        <button type="button" className={url ? 'secondary' : 'primary'}
          aria-disabled={waiting || undefined} onClick={recordOrStop}>
          {recording || state.phase === 'stopping' ? 'Stop' : url || state.phase === 'error' ? 'Record again' : 'Record'}
        </button>
        {url && (
          <>
            <PlaybackControls clip={{ path: url, demo: false }} audio={audio} playLabel="Play recording" />
            <button type="button" className="primary" disabled={!canFinish} onClick={finish}>Finish</button>
          </>
        )}
        {state.phase === 'error' && state.canSkip && (
          <a className="primary app-action" href="#/conversation">Continue to Conversation</a>
        )}
      </section>
    </div>
  )
}
