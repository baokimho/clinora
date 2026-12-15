import { useEffect, useRef, type Ref } from 'react'
import { useVoiceSession } from './useVoiceSession'
import './voice-chat.css'

const statusText = {
  idle: 'Ready to start',
  connecting: 'Connecting',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'AI speaking',
  ended: 'Call ended',
}

export function VoiceChat({ headingRef }: { headingRef: Ref<HTMLHeadingElement> }) {
  const call = useVoiceSession()
  const start = useRef<HTMLButtonElement>(null)
  const end = useRef<HTMLButtonElement>(null)
  const inCall = call.status !== 'idle' && call.status !== 'ended'

  useEffect(() => {
    if (inCall) end.current?.focus()
    else if (call.status === 'ended') start.current?.focus()
  }, [inCall, call.status === 'ended'])

  return (
    <section className="shell-page voice-chat" aria-labelledby="voice-title">
      <h1 ref={headingRef} tabIndex={-1} id="voice-title">Talk with AI</h1>
      <p className="page-intro">Practise speaking Finnish. Start a call and talk about any everyday topic.</p>
      <div className="voice-panel">
        <p className="voice-status" role="status">{statusText[call.status]}{call.muted ? ' · Mic muted' : ''}</p>
        {call.error && <p role="alert" className="account-error">{call.error}</p>}
        {call.audioBlocked && (
          <div className="voice-audio-notice">
            <p role="alert">Your browser blocked the AI audio. Enable audio to hear the reply.</p>
            <button className="secondary" type="button" onClick={() => void call.playAudio()}>Enable audio</button>
          </div>
        )}
        <div className="voice-actions">
          {inCall ? (
            <>
              <button className="primary" ref={end} type="button" onClick={call.end}>End</button>
              <button className="secondary" type="button" disabled={call.status === 'connecting'} onClick={call.toggleMute}>
                {call.muted ? 'Unmute' : 'Mute'}
              </button>
            </>
          ) : (
            <button className="primary" ref={start} type="button" onClick={() => void call.start()}>
              {call.error ? 'Retry' : 'Start'}
            </button>
          )}
        </div>
        <audio ref={call.audioRef} />
      </div>
      <p className="page-intro">Your microphone streams to OpenAI during the call. <a href="#/privacy">Privacy</a></p>
    </section>
  )
}
