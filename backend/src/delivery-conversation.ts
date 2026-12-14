export const deliveryConversation = {
  id: 'delivery-conversation',
  goal: 'Confirm which entrance the courier is at and say you’re coming downstairs.',
  opening: {
    finnish: 'Moi! Mä oon B-ovella. Pääsetkö alas?',
    english: 'Hi! I’m at entrance B. Can you come down?',
  },
  hint: { finnish: 'tulen alas', english: 'I’ll come downstairs' },
  meetingPoint: { entrance: 'B', label: 'Entrance B', finnish: 'B-ovella' },
  maxLearnerTurns: 5,
  maxMessageLength: 120,
} as const

export type ConversationTurn = { role: 'learner' | 'courier'; text: string }
export type ConversationReply = { reply: string; objectiveStatus: 'in_progress' | 'completed' }

export function isConversationText(value: unknown): value is string {
  return typeof value === 'string' && value.length <= deliveryConversation.maxMessageLength
    && Boolean(value.trim()) && !/[\p{Cc}\p{Cs}]/u.test(value)
}
