import type { MouseEvent, Ref } from 'react'
import { deliveryLessons, practiceTopics, type LessonSummary } from '../content/lesson-catalogue'

export const practicePath = '#/practice'

export function practiceLocation(hash: string) {
  const [, section, topicId, levelId] = hash.split('/')
  const topic = section === 'practice' ? practiceTopics.find(item => item.id === topicId) : undefined
  const level = topic?.levels.find(item => item.id === levelId)
  return { topic, level }
}

export function lessonCataloguePath(id: string) {
  const target = deliveryLessons.some(lesson => lesson.id === id) ? 'delivery-practice' : id
  for (const topic of practiceTopics) {
    const level = topic.levels.find(item => item.lessons.some(lesson => lesson.id === target))
    if (level) return `${practicePath}/${topic.id}/${level.id}`
  }
  return practicePath
}

export function LessonCards({ lessons, onOpen, completedIds }: {
  lessons: readonly LessonSummary[]
  onOpen: (event: MouseEvent<HTMLAnchorElement>) => void
  completedIds: readonly string[]
}) {
  return (
    <ul className="lesson-list shell-cards" role="list">
      {lessons.map(lesson => (
        <li key={lesson.id}>
          <a className="lesson-choice" id={`launch-${lesson.id}`} href={`#/lesson/${lesson.id}`}
            aria-label={lesson.title} aria-describedby={`goal-${lesson.id}`} onClick={onOpen}>
            <span>
              <strong>{lesson.title}</strong>
              <span className="choice-goal" id={`goal-${lesson.id}`}>{lesson.goal}</span>
              {completedIds.includes(lesson.id) && <span className="choice-goal">Completed</span>}
            </span>
            <span className="choice-arrow" aria-hidden="true">›</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

export function PracticeCatalogue({ hash, headingRef, onOpen, completedIds }: {
  hash: string
  headingRef: Ref<HTMLHeadingElement>
  onOpen: (event: MouseEvent<HTMLAnchorElement>) => void
  completedIds: readonly string[]
}) {
  const { topic, level } = practiceLocation(hash)
  const topicPath = topic ? `${practicePath}/${topic.id}` : practicePath
  return (
    <section className="shell-page" aria-labelledby="page-title">
      {topic && <a className="quiet room-exit" href={level ? topicPath : practicePath}>
        <span aria-hidden="true">←</span> {level ? 'Back to levels' : 'All topics'}
      </a>}
      <h1 id="page-title" ref={headingRef} tabIndex={-1}>{level?.title ?? topic?.title ?? 'Conversation practice'}</h1>
      <p className="page-intro">{level ? 'Choose a conversation.' : topic ? 'Choose a level.' : 'Choose a topic.'}</p>
      {level ? <LessonCards lessons={level.lessons} onOpen={onOpen} completedIds={completedIds} /> : (
        <ul className="lesson-list shell-cards" role="list">
          {(topic?.levels ?? practiceTopics).map(item => (
            <li key={item.id}>
              <a className="lesson-choice" href={`${topicPath}/${item.id}`}>
                <strong>{item.title}</strong>
                <span className="choice-arrow" aria-hidden="true">›</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
