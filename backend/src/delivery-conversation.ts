export const deliveryConversation = {
  id: 'delivery-conversation',
  goal: 'Confirm which entrance the courier is at and say you’re coming downstairs.',
  opening: {
    finnish: 'Moi! Mä oon B-ovella. Pääsetkö alas?',
    english: 'Hi! I’m at entrance B. Can you come down?',
  },
  hint: { finnish: 'tulen alas', english: 'I’ll come downstairs' },
  speaker: 'Courier',
  meetingPoint: { entrance: 'B', label: 'Entrance B', finnish: 'B-ovella' },
  maxLearnerTurns: 5,
  maxMessageLength: 120,
} as const
