import type { ReactNode, Ref } from 'react'
import type { Phrase, RecordedLine } from '../../content/scenario.types'
import { PlaybackControls } from './PlaybackControls'
import type { useLessonAudio } from './useLessonAudio'

export function PhraseText({ phrase, cue }: { phrase: Phrase; cue?: string }) {
  const index = cue ? phrase.finnish.indexOf(cue) : -1
  return (
    <div>
      <p className="finnish" lang="fi">
        {cue && index >= 0 ? (
          <>{phrase.finnish.slice(0, index)}<mark>{cue}</mark>{phrase.finnish.slice(index + cue.length)}</>
        ) : phrase.finnish}
      </p>
      <p className="translation">{phrase.english}</p>
    </div>
  )
}

export function VoiceMessage({ line, audio, titleRef, children, disabled }: {
  line: RecordedLine
  audio: ReturnType<typeof useLessonAudio>
  titleRef?: Ref<HTMLHeadingElement>
  children?: ReactNode
  disabled?: boolean
}) {
  return (
    <li className="voice-turn">
      <div className="voice-message">
        <h2 ref={titleRef} tabIndex={-1}>{line.speaker}</h2>
        <PlaybackControls clip={line.audio} audio={audio} playLabel="Play message" disabled={disabled} />
        <PhraseText phrase={line} />
      </div>
      {children}
    </li>
  )
}
