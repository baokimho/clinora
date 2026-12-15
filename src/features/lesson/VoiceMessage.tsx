import type { ReactNode, Ref } from 'react'
import type { AudioClip } from '../../content/scenario.types'
import { PlaybackControls } from './PlaybackControls'
import type { useLessonAudio } from './useLessonAudio'

type Caption = { finnish: string; english?: string }

export function PhraseText({ phrase, cue }: { phrase: Caption; cue?: string }) {
  const index = cue ? phrase.finnish.indexOf(cue) : -1
  return (
    <div>
      <p className="finnish" lang="fi">
        {cue && index >= 0 ? (
          <>{phrase.finnish.slice(0, index)}<mark>{cue}</mark>{phrase.finnish.slice(index + cue.length)}</>
        ) : phrase.finnish}
      </p>
      {phrase.english && <p className="translation">{phrase.english}</p>}
    </div>
  )
}

export function VoiceMessage({ line, audio, titleRef, children, disabled, unavailable }: {
  line: Caption & { speaker: string; audio?: AudioClip }
  audio: ReturnType<typeof useLessonAudio>
  titleRef?: Ref<HTMLHeadingElement>
  children?: ReactNode
  disabled?: boolean
  unavailable?: boolean
}) {
  return (
    <li className="voice-turn">
      <div className="voice-message">
        <h2 ref={titleRef} tabIndex={-1}>{line.speaker}</h2>
        {line.audio && <PlaybackControls clip={line.audio} audio={audio} playLabel="Play message" disabled={disabled} />}
        {unavailable && !line.audio && <p className="voice-label">Audio unavailable</p>}
        <PhraseText phrase={line} />
      </div>
      {children}
    </li>
  )
}
