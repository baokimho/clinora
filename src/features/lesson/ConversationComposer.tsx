import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { isConversationText, maxRecordingBytes, maxTranscriptLength } from '../../../backend/src/conversation-contract'
import { PlaybackControls } from './PlaybackControls'
import type { useLessonAudio } from './useLessonAudio'
import type { useMicrophoneRecording } from './useMicrophoneRecording'

export function ConversationComposer({ microphone, audio, micBusy, voice, pending, maxLength, input, hint, onSend }: {
  microphone: ReturnType<typeof useMicrophoneRecording>
  audio: ReturnType<typeof useLessonAudio>
  micBusy: boolean
  voice: boolean
  pending: boolean
  maxLength: number
  input: RefObject<HTMLInputElement | null>
  hint: ReactNode
  onSend: (text: string, recording?: Blob) => boolean
}) {
  const [draft, setDraft] = useState('')
  const [transcribed, setTranscribed] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [transcriptionError, setTranscriptionError] = useState('')
  const transcription = useRef<AbortController | null>(null)
  const transcribeButton = useRef<HTMLButtonElement>(null)
  const { state } = microphone
  const recording = state.phase === 'ready' ? state : null
  const awaitingMicrophone = state.phase === 'requesting' || state.phase === 'stopping'
  const validReply = isConversationText(draft.trim(), maxLength)
  const busy = pending || micBusy || transcribing
  const micStatus = state.phase === 'requesting' ? 'Waiting for microphone permission…'
    : state.phase === 'recording' ? 'Recording…'
    : state.phase === 'stopping' ? 'Finishing recording…'
    : transcribing ? 'Transcribing recording…' : ''

  useEffect(() => () => {
    transcription.current?.abort()
    transcription.current = null
  }, [])

  function recordOrStop() {
    if (state.phase === 'recording') {
      microphone.stop()
      return
    }
    audio.stop()
    if (transcribed) setDraft('')
    setTranscribed(false)
    setTranscriptionError('')
    void microphone.start()
  }

  async function transcribe() {
    if (!recording || transcription.current || pending) return
    if (recording.blob.size > maxRecordingBytes) {
      setTranscriptionError('This recording is too large. Record a shorter reply or type it.')
      return
    }
    const controller = new AbortController()
    transcription.current = controller
    setTranscribing(true)
    setTranscriptionError('')
    const failure = 'Could not transcribe the recording. Try again or type your reply.'
    try {
      const response = await fetch('/api/conversation/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': recording.blob.type || 'application/octet-stream' },
        body: recording.blob,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        referrerPolicy: 'strict-origin',
      })
      const result: { text?: unknown; error?: string } | null = await response.json()
      if (transcription.current !== controller || controller.signal.aborted) return
      if (!response.ok || !isConversationText(result?.text, maxTranscriptLength)) {
        setTranscriptionError(typeof result?.error === 'string' ? result.error : failure)
        return
      }
      setDraft(result.text)
      setTranscribed(true)
      if (document.activeElement === transcribeButton.current || document.activeElement === document.body) {
        input.current?.focus({ preventScroll: true })
      }
    } catch {
      if (transcription.current === controller && !controller.signal.aborted) setTranscriptionError(failure)
    } finally {
      if (transcription.current === controller) {
        transcription.current = null
        setTranscribing(false)
      }
    }
  }

  function discardRecording() {
    if (audio.clip?.path === recording?.url) audio.stop()
    microphone.clear()
    setTranscribed(false)
    setTranscriptionError('')
  }

  return (
    <div className={voice ? 'voice-composer' : 'review-card'} role="group" aria-label="Reply composer">
      {hint}
      {recording && (
        <div className="recording-preview">
          <PlaybackControls clip={{ path: recording.url, demo: false }} audio={audio} playLabel="Play recording" />
          <div className="recording-actions">
            {!transcribed && <button type="button" className="secondary" disabled={transcribing}
              ref={transcribeButton} aria-describedby="transcription-privacy"
              onClick={() => void transcribe()}>{transcriptionError ? 'Retry transcription' : 'Transcribe recording'}</button>}
            <button type="button" className="quiet" disabled={transcribing} onClick={() => {
              discardRecording()
              input.current?.focus()
            }}>Discard recording</button>
          </div>
          {!transcribed && <p id="transcription-privacy" className="voice-label">Transcribing sends this recording to OpenAI.</p>}
        </div>
      )}
      <form className="chat-composer" onSubmit={event => {
        event.preventDefault()
        if (busy || !validReply || !onSend(draft.trim(), recording?.blob)) return
        if (recording) discardRecording()
        setDraft('')
      }}>
        <label htmlFor="conversation-reply">{transcribed ? 'Review your transcript' : 'Your reply'}</label>
        <div>
          {voice && <button type="button" className="secondary" onClick={recordOrStop}
            disabled={awaitingMicrophone || pending || transcribing}>
            {state.phase === 'recording' ? 'Stop' : recording ? 'Record again' : 'Record'}
          </button>}
          <input id="conversation-reply" ref={input} value={draft} readOnly={pending || transcribing}
            onChange={event => setDraft(event.target.value)} maxLength={maxLength}
            autoComplete="off" enterKeyHint="send" lang="fi" aria-describedby="chat-privacy" />
          <button className="primary" type="submit" disabled={busy || !validReply}>Send</button>
        </div>
      </form>
      {draft.trim().length > maxLength && <p role="status">Shorten your reply to {maxLength} characters.</p>}
      {state.phase === 'error' && <p className="feedback correction" role="alert">{state.message} You can type your reply.</p>}
      {transcriptionError && <p className="feedback correction" role="alert">{transcriptionError}</p>}
      <p role="status" className={micStatus ? 'translation' : 'visually-hidden'}>{micStatus}</p>
      <p id="chat-privacy" className="voice-label">OpenAI processes the text you send. Avoid including personal information.</p>
    </div>
  )
}
