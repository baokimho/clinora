export type ConversationTurn = { role: 'learner' | 'courier'; text: string }
export type ConversationReply = {
  reply: string
  objectiveStatus: 'in_progress' | 'completed'
  audio?: string
}

export const maxRecordingBytes = 1024 * 1024
export const maxTranscriptLength = 500
export const maxEncodedReplyAudioLength = 1_400_000

export function isConversationText(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length <= maxLength
    && Boolean(value.trim()) && !/[\p{Cc}\p{Cs}]/u.test(value)
}
