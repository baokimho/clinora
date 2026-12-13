import type { Scenario } from './scenario.types'
import { apartmentViewingReschedule } from './scenarios/apartment-viewing-reschedule'
import { deliveryDoorB } from './scenarios/delivery-door-b'
import { maintenanceReschedule } from './scenarios/maintenance-reschedule'

export type LessonSummary = Pick<Scenario, 'id' | 'title' | 'goal'>

const activities = [deliveryDoorB, maintenanceReschedule, apartmentViewingReschedule]

export const lessonCatalogue: readonly LessonSummary[] = activities.map(({ id, title, goal }) => ({ id, title, goal }))

export function resolveActivity(id: string): Scenario {
  return activities.find(activity => activity.id === id)!
}
