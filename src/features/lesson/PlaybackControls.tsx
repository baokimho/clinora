import type { AudioClip } from '../../content/scenario.types'
import type { useLessonAudio } from './useLessonAudio'

const playbackLabels = {
  idle: '',
  loading: 'Loading audio…',
  playing: 'Playing',
  paused: 'Paused',
  ended: 'Playback finished',
  error: 'Audio unavailable',
}

export function PlaybackControls({ clip, audio, playLabel, disabled }: {
  clip: AudioClip
  audio: ReturnType<typeof useLessonAudio>
  playLabel: string
  disabled?: boolean
}) {
  const { pause, replay, resume } = audio
  const status = audio.clip?.path === clip.path ? audio.status : 'idle'
  const active = status === 'playing' || status === 'loading'
  const label = active ? 'Pause' : status === 'paused' ? 'Resume'
    : status === 'error' ? 'Try audio again' : status === 'ended' ? 'Replay' : playLabel

  return (
    <div className="player-controls">
      <button type="button" className="quiet" disabled={disabled}
        onClick={active ? pause : status === 'paused' ? resume : () => replay(clip)}>
        {label}
      </button>
      {clip.demo && <span className="voice-label">{clip.generated ? 'Demo voice · AI-generated' : 'Demo voice'}</span>}
      <span role="status" className={status === 'error' ? 'playback-status' : 'visually-hidden'}>
        {playbackLabels[status]}
      </span>
    </div>
  )
}
