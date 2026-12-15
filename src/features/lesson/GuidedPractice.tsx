import { useEffect, useState } from 'react'
import type { GuidedConversationActivity } from '../../content/delivery-topic'
import { ConversationLesson } from './ConversationLesson'
import { VocabularyLesson } from './VocabularyLesson'

export function GuidedPractice({ activity, onComplete, onStep }: {
  activity: GuidedConversationActivity
  onComplete: () => void
  onStep: (step: { current: number; total: number }) => void
}) {
  const [inCall, setInCall] = useState(false)
  useEffect(() => { onStep({ current: inCall ? 2 : 1, total: 2 }) }, [inCall, onStep])

  return inCall ? (
    <ConversationLesson activity={activity.conversation} practice={activity} onComplete={onComplete} />
  ) : (
    <VocabularyLesson activity={activity.preparation} onNext={() => setInCall(true)} />
  )
}
