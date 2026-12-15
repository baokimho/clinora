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

export type ConversationActivity = {
  kind: 'conversation'
  id: keyof typeof revisions
  revision: number
  opening: Phrase
  hint: Phrase
  speaker: string
  recap: { title: string; detail: string }
  maxLearnerTurns: number
  maxMessageLength: number
}

export type ConversationVoice = {
  openingAudio: AudioClip
  model: Phrase & { audio: AudioClip }
}

export type GuidedConversationActivity = {
  kind: 'guided-conversation'
  id: keyof typeof revisions
  revision: number
  title: string
  goal: string
  conversation: ConversationActivity
  voice: ConversationVoice
}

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
const practiceId = 'delivery-practice'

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
    recap: { title: 'You agreed to meet', detail: deliveryConversation.meetingPoint.label },
  },
}

export const deliveryPractice: GuidedConversationActivity = {
  kind: 'guided-conversation',
  id: practiceId,
  revision: revisions[practiceId],
  title: deliveryTopic.title,
  goal: deliveryTopic.goal,
  conversation: deliveryTopic.conversation,
  voice: {
    openingAudio: deliveryDoorB.opening.audio,
    model: {
      finnish: 'Joo, tulen alas.',
      english: 'Yes, I’ll come downstairs.',
      audio: { path: 'audio/delivery-door-b/model-coming-down.wav', demo: true },
    },
  },
}
