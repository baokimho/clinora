import type { Scenario } from './scenario.types'
import { deliveryTopic } from './delivery-topic'
import { apartmentViewingReschedule } from './scenarios/apartment-viewing-reschedule'
import { deliveryDoorB } from './scenarios/delivery-door-b'
import { maintenanceReschedule } from './scenarios/maintenance-reschedule'

export type LessonSummary = Pick<Scenario, 'id' | 'title' | 'goal'>

type Activity = { kind: 'scripted-call'; scenario: Scenario }
  | typeof deliveryTopic.vocabulary
  | typeof deliveryTopic.listenAndSpeak
  | typeof deliveryTopic.conversation

const calls = [deliveryDoorB, maintenanceReschedule, apartmentViewingReschedule]

export const scriptedLessons: readonly LessonSummary[] = calls
const deliveryActivities = [deliveryTopic.vocabulary, deliveryTopic.listenAndSpeak, deliveryTopic.conversation]
export const deliveryLessons = deliveryActivities.map(({ kind, id }) => ({
  kind, id, title: deliveryTopic.title, goal: deliveryTopic.goal,
}))
export const lessonCatalogue = [...scriptedLessons, ...deliveryLessons]

export function resolveActivity(id: string): Activity | undefined {
  const deliveryActivity = deliveryActivities.find(activity => activity.id === id)
  if (deliveryActivity) return deliveryActivity
  const scenario = calls.find(call => call.id === id)
  return scenario && { kind: 'scripted-call', scenario }
}
