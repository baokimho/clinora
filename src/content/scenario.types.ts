export type Phrase = {
  finnish: string
  english: string
}

export type Line = Phrase & { speaker: string }

export type AudioClip = {
  path: string
  demo: boolean
  generated?: boolean
}

export type RecordedLine = Line & { audio: AudioClip }
export type AnswerOption = { id: string; label: string; feedback?: string }

export type Scenario = {
  id: string
  revision: number
  title: string
  goal: string
  prompt: string
  warmup: {
    example: Phrase & { audio?: AudioClip }
    cue: Phrase
    question: string
    options: readonly AnswerOption[]
    expectedOptionId: string
    feedback: { success: string; correction: string }
  }
  opening: RecordedLine
  clarification?: { label: string; question: Line; reply: RecordedLine }
  answerPrompt: string
  options: readonly AnswerOption[]
  expectedOptionId: string
  review: {
    success: string
    correction: string
    detail?: string
    cue: Phrase
    note?: { spoken: string; standard: string; meaning: string }
  }
}
