import type { Scenario } from '../scenario.types'
import revisions from '../../../backend/src/lesson-revisions.json'

export const apartmentViewingReschedule: Scenario = {
  id: 'apartment-viewing-reschedule',
  revision: revisions['apartment-viewing-reschedule'],
  title: 'Reschedule an apartment viewing',
  goal: 'Confirm a new day and time',
  prompt: 'The caller needs to move your apartment viewing. Confirm the new day and time.',
  warmup: {
    example: { finnish: 'Käviskö keskiviikkona neljältä iltapäivällä?', english: 'Would Wednesday at four in the afternoon work?' },
    cue: { finnish: 'keskiviikkona neljältä iltapäivällä', english: 'Wednesday at 16:00' },
    question: 'Which day and time are suggested?',
    options: [
      { id: 'wednesday-16-00', label: 'Wednesday, 16:00' },
      { id: 'thursday-16-00', label: 'Thursday, 16:00' },
      { id: 'wednesday-17-00', label: 'Wednesday, 17:00', feedback: 'Wednesday is right. The example suggests 16:00.' },
    ],
    expectedOptionId: 'wednesday-16-00',
    feedback: {
      success: 'Correct. The example suggests Wednesday at 16:00.',
      correction: '16:00 is right. The example suggests Wednesday.',
    },
  },
  opening: {
    speaker: 'Caller',
    finnish: 'Moi! Soitan asuntonäytöstä. Näyttö oli sovittu tiistaille kello viideksi iltapäivällä. Käviskö torstaina kuudelta illalla?',
    english: 'Hi! I’m calling about the apartment viewing. It was scheduled for Tuesday at five in the afternoon. Would Thursday at six in the evening work?',
    audio: { path: 'audio/apartment-viewing-reschedule/opening.wav', demo: true },
  },
  clarification: {
    label: 'Ask for the new day and time',
    question: {
      speaker: 'You',
      finnish: 'Anteeksi, mikä päivä ja monelta?',
      english: 'Sorry, what day and what time?',
    },
    reply: {
      speaker: 'Caller',
      finnish: 'Torstaina kello kuudelta illalla.',
      english: 'Thursday at six in the evening.',
      audio: { path: 'audio/apartment-viewing-reschedule/reply.wav', demo: true },
    },
  },
  answerPrompt: 'Choose the new viewing',
  options: [
    {
      id: 'tuesday-18-00',
      label: 'Tuesday, 18:00',
      feedback: '18:00 is the right time. Tuesday was the original day. The new day is Thursday.',
    },
    {
      id: 'thursday-17-00',
      label: 'Thursday, 17:00',
      feedback: 'Thursday is the right day. 17:00 was the original time. The new time is 18:00.',
    },
    {
      id: 'thursday-18-00',
      label: 'Thursday, 18:00',
      feedback: 'You got both details right. The viewing moved from Tuesday at 17:00 to Thursday at 18:00.',
    },
  ],
  expectedOptionId: 'thursday-18-00',
  review: {
    success: 'Correct. The new viewing is Thursday at 18:00.',
    correction: 'The new viewing is Thursday at 18:00.',
    cue: { finnish: 'Käviskö torstaina kuudelta illalla?', english: 'Would Thursday at six in the evening work?' },
  },
}
