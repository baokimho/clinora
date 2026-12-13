import type { Scenario } from '../scenario.types'
import revisions from '../../../backend/src/lesson-revisions.json'

export const deliveryDoorB: Scenario = {
  id: 'delivery-door-b',
  revision: revisions['delivery-door-b'],
  title: 'Pick up a delivery',
  goal: 'Find the courier’s entrance',
  prompt: 'A courier is outside your building. Find the right entrance.',
  warmup: {
    example: {
      finnish: 'Mä oon A-ovella.',
      english: 'I’m at entrance A.',
      audio: { path: 'audio/delivery-door-b/example-entrance-a.wav', demo: true },
    },
    cue: { finnish: 'A-ovella', english: 'at entrance A' },
    question: 'Which entrance is mentioned?',
    options: [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' },
    ],
    expectedOptionId: 'a',
    feedback: {
      success: 'Correct. The example mentions entrance A.',
      correction: 'The example mentions entrance A.',
    },
  },
  opening: {
    speaker: 'Courier',
    finnish: 'Moi! Mä oon B-ovella. Pääsetkö alas?',
    english: 'Hi! I’m at entrance B. Can you come down?',
    audio: { path: 'audio/delivery-door-b/opening.wav', demo: true },
  },
  clarification: {
    label: 'Ask which entrance',
    question: {
      speaker: 'You',
      finnish: 'Anteeksi, A- vai B-ovella?',
      english: 'Sorry, are you at entrance A or B?',
    },
    reply: {
      speaker: 'Courier',
      finnish: 'B-ovella, kadun puolella.',
      english: 'At entrance B, on the street side.',
      audio: { path: 'audio/delivery-door-b/reply.wav', demo: true },
    },
  },
  answerPrompt: 'Which entrance is the courier at?',
  options: [
    { id: 'entrance-a', label: 'Entrance A' },
    { id: 'entrance-b', label: 'Entrance B' },
  ],
  expectedOptionId: 'entrance-b',
  review: {
    success: 'Correct. The courier is at entrance B.',
    correction: 'The courier is at entrance B.',
    cue: { finnish: 'B-ovella', english: 'at entrance B' },
    note: { spoken: 'mä oon', standard: 'minä olen', meaning: 'I am' },
  },
}
