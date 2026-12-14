import revisions from '../../backend/src/lesson-revisions.json'
import { deliveryConversation } from '../../backend/src/delivery-conversation'
import type { AnswerOption, AudioClip, Phrase } from './scenario.types'
import { deliveryDoorB, deliveryEntranceQuestion } from './scenarios/delivery-door-b'

type VocabularyActivity = {
  kind: 'vocabulary'
  id: keyof typeof revisions
  revision: number
  phrases: readonly (Phrase & { example?: Phrase & { audio: AudioClip } })[]
  check: {
    phrase: Phrase
    options: readonly AnswerOption[]
    expectedOptionId: string
  }
}

export type ListenAndSpeakActivity = {
  kind: 'listen-and-speak'
  id: keyof typeof revisions
  revision: number
  model: Phrase & { audio: AudioClip }
}

export type ConversationActivity = typeof deliveryConversation & { kind: 'conversation'; revision: number }

type DeliveryTopic = {
  title: string
  goal: string
  vocabulary: VocabularyActivity
  listenAndSpeak: ListenAndSpeakActivity
  conversation: ConversationActivity
}

const entrance = deliveryDoorB.review.cue
const doorExample = deliveryDoorB.warmup.example
const vocabularyId = 'delivery-vocabulary'
const listenAndSpeakId = 'delivery-listen-and-speak'

export const deliveryTopic: DeliveryTopic = {
  title: deliveryDoorB.title,
  goal: deliveryConversation.goal,
  vocabulary: {
    kind: 'vocabulary',
    id: vocabularyId,
    revision: revisions[vocabularyId],
    phrases: [
      {
        finnish: 'ovi',
        english: 'door',
        example: doorExample.audio ? { ...doorExample, audio: doorExample.audio } : undefined,
      },
      {
        ...entrance,
        example: deliveryDoorB.opening,
      },
      deliveryConversation.hint,
    ],
    check: {
      phrase: entrance,
      options: [
        { id: 'a', label: 'At entrance A' },
        { id: 'b', label: 'At entrance B' },
      ],
      expectedOptionId: 'b',
    },
  },
  listenAndSpeak: {
    kind: 'listen-and-speak',
    id: listenAndSpeakId,
    revision: revisions[listenAndSpeakId],
    model: {
      ...deliveryEntranceQuestion,
      audio: { path: 'audio/delivery-door-b/model-entrance-question.wav', demo: true },
    },
  },
  conversation: {
    ...deliveryConversation,
    kind: 'conversation',
    revision: revisions[deliveryConversation.id],
  },
}
