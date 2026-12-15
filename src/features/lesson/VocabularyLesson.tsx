import { useEffect, useRef, useState } from 'react'
import type { deliveryTopic } from '../../content/delivery-topic'
import { PlaybackControls } from './PlaybackControls'
import { useLessonAudio } from './useLessonAudio'

export function VocabularyLesson({ activity, onComplete, onStep, onNext }: {
  activity: typeof deliveryTopic.vocabulary
  onComplete?: () => void
  onStep?: (step: { current: number; total: number }) => void
  onNext?: () => void
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [choice, setChoice] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const started = useRef(false)
  const audio = useLessonAudio()
  const { check, phrases } = activity
  const correct = choice === check.expectedOptionId

  useEffect(() => { onStep?.({ current: step, total: 3 }) }, [onStep, step])
  useEffect(() => { if (started.current) heading.current?.focus() }, [step])

  function goTo(next: 1 | 2 | 3) {
    started.current = true
    audio.stop()
    setStep(next)
  }

  return (
    <div className="lesson">
      {step === 1 ? (
        <section className="warmup-card">
          <div className="example">
            <h2 ref={heading} tabIndex={-1}>Learn the phrases</h2>
          </div>
          {phrases.map(phrase => (
            <div className="practice" key={phrase.finnish}>
              <div>
                <p className="finnish" lang="fi">{phrase.finnish}</p>
                <p className="translation">{phrase.english}</p>
              </div>
              {phrase.example && (
                <div>
                  <p lang="fi">{phrase.example.finnish}</p>
                  <p className="translation">{phrase.example.english}</p>
                  <PlaybackControls clip={phrase.example.audio} audio={audio} playLabel="Play example" />
                </div>
              )}
            </div>
          ))}
          <div className="practice">
            <button type="button" className="primary" onClick={() => goTo(2)}>Check your recall</button>
          </div>
        </section>
      ) : step === 2 ? (
        <form className="review-card" onSubmit={event => {
          event.preventDefault()
          if (!choice) return
          goTo(3)
          onComplete?.()
        }}>
          <h2 ref={heading} tabIndex={-1}>Check your recall</h2>
          <fieldset className="vocabulary-check">
            <legend>What does <strong lang="fi">{check.phrase.finnish}</strong> mean?</legend>
            {check.options.map(option => (
              <label key={option.id}>
                <input type="radio" name="meaning" value={option.id} checked={choice === option.id}
                  onChange={() => setChoice(option.id)} required />
                {option.label}
              </label>
            ))}
          </fieldset>
          <button type="submit" className="primary">Check answer</button>
        </form>
      ) : (
        <section className="review-card">
          <div className={`feedback ${correct ? 'success' : 'correction'}`}>
            <h2 ref={heading} tabIndex={-1}>{correct ? 'Correct!' : 'Not quite'}</h2>
            <p><strong lang="fi">{check.phrase.finnish}</strong> means “{check.phrase.english}”.</p>
          </div>
          {onNext
            ? <button type="button" className="primary" onClick={onNext}>Continue to the call</button>
            : <a className="primary app-action" href="#/lesson/delivery-listen-and-speak">Continue to Listen &amp; Speak</a>}
          <button type="button" className="quiet" onClick={() => { setChoice(''); goTo(1) }}>Try again</button>
        </section>
      )}
    </div>
  )
}
