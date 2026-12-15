import { useState, type MouseEvent, type Ref } from 'react'
import { resolveActivity, type LessonSummary } from '../content/lesson-catalogue'
import { InboxLesson } from '../features/lesson/InboxLesson'
import { VocabularyLesson } from '../features/lesson/VocabularyLesson'
import { ListenAndSpeakLesson } from '../features/lesson/ListenAndSpeakLesson'
import { ConversationLesson } from '../features/lesson/ConversationLesson'
import { GuidedPractice } from '../features/lesson/GuidedPractice'

export function LessonRoom({ lesson, headingRef, exit, onExit, onComplete }: {
  lesson: LessonSummary
  headingRef: Ref<HTMLHeadingElement>
  exit: { href: string; label: string }
  onExit: (event: MouseEvent<HTMLAnchorElement>) => void
  onComplete: () => void
}) {
  const [step, setStep] = useState<{ current: number; total: number } | null>(null)
  const activity = resolveActivity(lesson.id)
  return (
    <section className="lesson-room" aria-labelledby="room-title">
      <header className="room-header">
        <div className="room-nav">
          <a className="quiet room-exit" href={exit.href} onClick={onExit}>
            <span aria-hidden="true">←</span> {exit.label}
          </a>
          {step && <progress aria-label="Lesson steps" value={step.current} max={step.total} />}
        </div>
        <h1 id="room-title" ref={headingRef} tabIndex={-1}>{lesson.title}</h1>
        <p className="lesson-goal">{lesson.goal}</p>
      </header>
      {activity?.kind === 'scripted-call' && (
        <InboxLesson scenario={activity.scenario} onComplete={onComplete} onStep={setStep} />
      )}
      {activity?.kind === 'vocabulary' && (
        <VocabularyLesson activity={activity} onComplete={onComplete} onStep={setStep} />
      )}
      {activity?.kind === 'listen-and-speak' && (
        <ListenAndSpeakLesson activity={activity} onComplete={onComplete} onStep={setStep} />
      )}
      {activity?.kind === 'conversation' && (
        <ConversationLesson activity={activity} onComplete={onComplete} />
      )}
      {activity?.kind === 'guided-conversation' && (
        <GuidedPractice activity={activity} onComplete={onComplete} onStep={setStep} />
      )}
    </section>
  )
}
