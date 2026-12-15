import type { Scenario } from './scenario.types'
import { deliveryPractice, deliveryTopic } from './delivery-topic'
import { apartmentViewingReschedule } from './scenarios/apartment-viewing-reschedule'
import { deliveryDoorB } from './scenarios/delivery-door-b'
import { maintenanceReschedule } from './scenarios/maintenance-reschedule'

export type LessonSummary = Pick<Scenario, 'id' | 'title' | 'goal'>

type Activity = { kind: 'scripted-call'; scenario: Scenario }
  | typeof deliveryPractice
  | typeof deliveryTopic.vocabulary
  | typeof deliveryTopic.listenAndSpeak
  | typeof deliveryTopic.conversation

const calls = [deliveryDoorB, maintenanceReschedule, apartmentViewingReschedule]

export const scriptedLessons: readonly LessonSummary[] = calls
const deliveryActivities = [deliveryTopic.vocabulary, deliveryTopic.listenAndSpeak, deliveryTopic.conversation]
export const deliveryLessons = deliveryActivities.map(({ kind, id }) => ({
  kind, id, title: deliveryTopic.title, goal: deliveryTopic.goal,
}))
export const lessonCatalogue = [deliveryPractice, ...scriptedLessons, ...deliveryLessons]

type PracticeTopic = {
  id: string
  title: string
  levels: readonly {
    id: 'a1' | 'a2'
    title: string
    lessons: readonly LessonSummary[]
  }[]
}

export const practiceTopics: readonly PracticeTopic[] = [
  {
    id: 'deliveries',
    title: 'Deliveries',
    levels: [{ id: 'a1', title: 'A1 · Beginner', lessons: [
      deliveryPractice,
      { ...deliveryDoorB, title: 'Courier entrance call' },
    ] }],
  },
  {
    id: 'maintenance',
    title: 'Home maintenance',
    levels: [{ id: 'a2', title: 'A2 · Elementary', lessons: [maintenanceReschedule] }],
  },
  {
    id: 'housing',
    title: 'Housing',
    levels: [{ id: 'a2', title: 'A2 · Elementary', lessons: [apartmentViewingReschedule] }],
  },
]

export function resolveActivity(id: string): Activity | undefined {
  if (id === deliveryPractice.id) return deliveryPractice
  const deliveryActivity = deliveryActivities.find(activity => activity.id === id)
  if (deliveryActivity) return deliveryActivity
  const scenario = calls.find(call => call.id === id)
  return scenario && { kind: 'scripted-call', scenario }
}
