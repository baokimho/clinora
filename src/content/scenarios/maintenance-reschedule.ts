import type { Scenario } from '../scenario.types'
import revisions from '../../../backend/src/lesson-revisions.json'

export const maintenanceReschedule: Scenario = {
  id: 'maintenance-reschedule',
  revision: revisions['maintenance-reschedule'],
  title: 'Reschedule a maintenance visit',
  goal: 'Confirm a new time',
  prompt: 'A maintenance worker needs to move your appointment. Confirm the new time.',
  warmup: {
    example: { finnish: 'Käviskö sulle kahdeksalta?', english: 'Would eight work for you?' },
    cue: { finnish: 'Käviskö sulle', english: 'Would it work for you?' },
    question: 'What time is being suggested?',
    options: [
      { id: '08-00', label: '08:00' },
      { id: '09-00', label: '09:00' },
    ],
    expectedOptionId: '08-00',
    feedback: {
      success: 'Correct. The example suggests 08:00.',
      correction: 'The example suggests 08:00. The time comes after the suggestion phrase.',
    },
  },
  opening: {
    speaker: 'Maintenance worker',
    finnish: 'Moi, täällä huoltomies. Me sovittiin käynti aamuyhdeksäksi. Käviskö sulle kymmeneltä?',
    english: 'Hi, it’s the maintenance worker. We agreed on a visit at nine in the morning. Would ten work for you?',
    audio: { path: 'audio/maintenance-reschedule/opening.wav', demo: true },
  },
  clarification: {
    label: 'Ask for the new time',
    question: {
      speaker: 'You',
      finnish: 'Anteeksi, monelta sä tuut?',
      english: 'Sorry, what time are you coming?',
    },
    reply: {
      speaker: 'Maintenance worker',
      finnish: 'Aamulla kymmeneltä.',
      english: 'At ten in the morning.',
      audio: { path: 'audio/maintenance-reschedule/reply.wav', demo: true },
    },
  },
  answerPrompt: 'Choose the new time',
  options: [
    { id: '09-00', label: '09:00' },
    { id: '10-00', label: '10:00' },
  ],
  expectedOptionId: '10-00',
  review: {
    success: 'Correct. The new time is 10:00.',
    correction: 'The new time is 10:00.',
    detail: '09:00 was the original time. 10:00 is the new time.',
    cue: { finnish: 'Käviskö sulle kymmeneltä?', english: 'Would ten work for you?' },
    note: { spoken: 'käviskö', standard: 'kävisikö', meaning: 'would it work?' },
  },
}
