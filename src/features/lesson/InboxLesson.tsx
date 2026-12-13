import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import type { Phrase, RecordedLine, Scenario } from '../../content/scenario.types'
import { advanceAttempt, startAttempt } from './lesson-session'
import { PlaybackControls } from './PlaybackControls'
import { useLessonAudio } from './useLessonAudio'

function PhraseText({ phrase, cue }: { phrase: Phrase; cue?: string }) {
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

function VoiceMessage({ line, audio, titleRef, children }: {
  line: RecordedLine
  audio: ReturnType<typeof useLessonAudio>
  titleRef?: Ref<HTMLHeadingElement>
  children?: ReactNode
}) {
  const transcript = useRef<HTMLDetailsElement>(null)
  const failed = audio.clip?.path === line.audio.path && audio.status === 'error'

  useEffect(() => {
    if (failed && transcript.current) transcript.current.open = true
  }, [failed])

  return (
    <li className="voice-turn">
      <div className="voice-message">
        <h2 ref={titleRef} tabIndex={-1}>{line.speaker}</h2>
        <div className="voice-actions">
          <PlaybackControls clip={line.audio} audio={audio} playLabel="Play message" />
          <details ref={transcript}>
            <summary>Read transcript</summary>
            <PhraseText phrase={line} />
          </details>
        </div>
      </div>
      {children}
    </li>
  )
}

export function InboxLesson({ scenario, onComplete, onStep }: {
  scenario: Scenario
  onComplete: () => void
  onStep: (step: { current: number; total: number }) => void
}) {
  const { warmup, opening, clarification, review } = scenario
  const [practiceChoice, setPracticeChoice] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(startAttempt)
  const [asked, setAsked] = useState(false)
  const [settledPaths, setSettledPaths] = useState<string[]>([])
  const phase = useRef<HTMLParagraphElement>(null)
  const started = useRef(false)
  const turnTitle = useRef<HTMLHeadingElement>(null)
  const questionTitle = useRef<HTMLHeadingElement>(null)
  const reviewTitle = useRef<HTMLHeadingElement>(null)
  const audio = useLessonAudio(clip => {
    if (clip.path === warmup.example.audio?.path) return
    setSettledPaths(paths => paths.includes(clip.path) ? paths : [...paths, clip.path])
  })
  const inCall = attempt.step !== 'start'
  const result = attempt.step === 'review' ? attempt : null
  const step = result ? 3 : inCall ? 2 : 1
  const currentLine = asked && clarification ? clarification.reply : opening
  const ready = settledPaths.includes(currentLine.audio.path)
  const practiceCorrect = practiceChoice === warmup.expectedOptionId
  const selectedOption = result && scenario.options.find(option => option.id === result.optionId)
  const practiceFeedback = practiceCorrect ? warmup.feedback.success
    : warmup.options.find(option => option.id === practiceChoice)?.feedback ?? warmup.feedback.correction
  const callFeedback = selectedOption?.feedback ?? review.detail

  useEffect(() => { onStep({ current: step, total: 3 }) }, [onStep, step])

  useEffect(() => {
    if (inCall) turnTitle.current?.focus()
    else if (started.current) phase.current?.focus()
  }, [inCall, asked])

  useEffect(() => {
    if (ready && (document.activeElement === turnTitle.current || document.activeElement === document.body)) {
      questionTitle.current?.focus()
    }
  }, [ready])

  useEffect(() => {
    if (result) reviewTitle.current?.focus()
  }, [result])

  function startCall() {
    started.current = true
    setAttempt(advanceAttempt(scenario, attempt, { type: 'answer-call' }))
    audio.replay(opening.audio)
  }

  function ask() {
    if (!clarification) return
    const question = advanceAttempt(scenario, attempt, { type: 'ask' })
    setAttempt(advanceAttempt(scenario, question, { type: 'hear-reply' }))
    setAsked(true)
    audio.replay(clarification.reply.audio)
  }

  function choose(optionId: string) {
    const answer = advanceAttempt(scenario, attempt, { type: 'choose' })
    const next = advanceAttempt(scenario, answer, { type: 'submit', optionId })
    setAttempt(next)
    if (next.step === 'review') onComplete()
  }

  function retry() {
    audio.stop()
    setAttempt(advanceAttempt(scenario, attempt, { type: 'retry' }))
    setPracticeChoice(null)
    setAsked(false)
    setSettledPaths([])
  }

  const answerCard = ready && !result && (
    <section className="answer-card" aria-labelledby="call-question">
      <h3 id="call-question" ref={questionTitle} tabIndex={-1}>{scenario.answerPrompt}</h3>
      <div className="answer-options">
        {scenario.options.map(option => (
          <button key={option.id} type="button" className="secondary" onClick={() => choose(option.id)}>
            {option.label}
          </button>
        ))}
      </div>
      {!asked && clarification && <button type="button" className="quiet" onClick={ask}>{clarification.label}</button>}
    </section>
  )

  return (
    <div className="lesson">
      <p className="phase-label" ref={phase} tabIndex={-1}>{result ? 'Review' : inCall ? 'Try the call' : 'Warm-up'}</p>

      {!inCall ? (
        <div className="warmup-card">
          <section className="example" aria-labelledby="learn-heading">
            <h2 id="learn-heading">Learn</h2>
            <PhraseText phrase={warmup.example} cue={warmup.cue.finnish} />
            {warmup.example.audio ? (
              <PlaybackControls clip={warmup.example.audio} audio={audio} playLabel="Play example" />
            ) : <p className="voice-label">Text example</p>}
            <p className="cue">Listen for <strong lang="fi">{warmup.cue.finnish}</strong> <span>· {warmup.cue.english}</span></p>
          </section>
          <section className="practice" aria-labelledby="practice-heading">
            <h2 id="practice-heading">Practise</h2>
            <p className="practice-question">{warmup.question}</p>
            <div className="answer-options">
              {warmup.options.map(option => (
                <button key={option.id} type="button" className="secondary"
                  aria-pressed={practiceChoice === option.id} onClick={() => setPracticeChoice(option.id)}>
                  {option.label}
                </button>
              ))}
            </div>
            <div aria-live="polite" className={practiceChoice === null ? undefined
              : `feedback ${practiceCorrect ? 'success' : 'correction'}`}>
              {practiceChoice !== null && practiceFeedback}
            </div>
            {practiceChoice !== null && <button type="button" className="primary" onClick={startCall}>Try the call</button>}
          </section>
        </div>
      ) : (
        <>
          <p className="prompt">{scenario.prompt}</p>
          <ol className="conversation" role="list" aria-label="Conversation">
            <VoiceMessage line={opening} audio={audio} titleRef={asked ? undefined : turnTitle}>
              {!asked && answerCard}
            </VoiceMessage>
            {asked && clarification && (
              <>
                <li className="learner-message">
                  <p className="speaker">{clarification.question.speaker}</p>
                  <PhraseText phrase={clarification.question} />
                </li>
                <VoiceMessage line={clarification.reply} audio={audio} titleRef={turnTitle}>{answerCard}</VoiceMessage>
              </>
            )}
          </ol>
          {result && (
            <section className="review-card" aria-labelledby="review-title">
              <div className={`feedback ${result.correct ? 'success' : 'correction'}`}>
                <h2 id="review-title" ref={reviewTitle} tabIndex={-1}>{result.correct ? review.success : review.correction}</h2>
                {callFeedback && <p>{callFeedback}</p>}
              </div>
              <div className="review-cue">
                <h3>What to listen for</h3>
                <PhraseText phrase={review.cue} cue={review.cue.finnish} />
                {review.note && (
                  <p className="cue">
                    <span lang="fi">{review.note.spoken} → {review.note.standard}</span> · {review.note.meaning}
                  </p>
                )}
              </div>
              <button type="button" className="primary" onClick={retry}>Try again</button>
            </section>
          )}
        </>
      )}
    </div>
  )
}
