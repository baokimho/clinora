import type { Scenario } from '../../content/scenario.types'

export type Attempt =
  | { step: 'start' | 'listen' | 'answer' }
  | { step: 'clarify'; heardReply: boolean }
  | { step: 'review'; optionId: string; correct: boolean }

export type LessonAction =
  | { type: 'answer-call' | 'ask' | 'hear-reply' | 'choose' | 'retry' }
  | { type: 'submit'; optionId: string }

export function startAttempt(): Attempt {
  return { step: 'start' }
}

export function advanceAttempt(scenario: Scenario, attempt: Attempt, action: LessonAction): Attempt {
  switch (action.type) {
    case 'answer-call':
      return attempt.step === 'start' ? { step: 'listen' } : attempt
    case 'ask':
      return attempt.step === 'listen' && scenario.clarification
        ? { step: 'clarify', heardReply: false }
        : attempt
    case 'hear-reply':
      return attempt.step === 'clarify' && !attempt.heardReply
        ? { step: 'clarify', heardReply: true }
        : attempt
    case 'choose':
      return attempt.step === 'listen' || (attempt.step === 'clarify' && attempt.heardReply)
        ? { step: 'answer' }
        : attempt
    case 'submit':
      return attempt.step === 'answer' && scenario.options.some(option => option.id === action.optionId)
        ? { step: 'review', optionId: action.optionId, correct: action.optionId === scenario.expectedOptionId }
        : attempt
    case 'retry':
      return startAttempt()
  }
}
