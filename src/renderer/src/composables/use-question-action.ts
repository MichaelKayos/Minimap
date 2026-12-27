import { ref } from 'vue'
import type { QuestionAction } from '../../../shared/agent-inbox/questions'
import { useInboxAttentionStore } from '../stores/inbox-attention'

/**
 * Sendet, was der Nutzer mit einer Frage tut, höchstens einmal zugleich. Eine erledigte Frage nimmt nichts mehr an; nach
 * einem Rat bleibt sie offen.
 */
export function useQuestionAction(
  question: () => Pick<QuestionAction, 'threadId' | 'messageId'>,
  accepted: () => void
) {
  const attention = useInboxAttentionStore()
  const busy = ref(false)
  const failed = ref(false)
  /** Der Lauf, der fragte, ist zu Ende: Die Antwort wurde nicht geschrieben (agent-inbox/13). */
  const runEnded = ref(false)
  const finished = ref(false)

  function settle(kind: QuestionAction['action']['kind'], messageId: string, next: boolean): void {
    accepted()
    finished.value = kind !== 'advice'
    if (kind !== 'answer') return
    attention.continueReview = next
    if (next) attention.nextAction(messageId)
  }

  /** `next` geht nach einer Antwort zum nächsten Eintrag in „Braucht dich“. */
  async function act(action: QuestionAction['action'], next = false): Promise<void> {
    if (busy.value || finished.value) return
    busy.value = true
    failed.value = false
    const { threadId, messageId } = question()
    const result = await attention.act({ threadId, messageId, action })
    const reason = 'reason' in result ? result.reason : undefined
    failed.value = reason !== undefined
    runEnded.value = reason === 'run-ended'
    if (reason === undefined) settle(action.kind, messageId, next)
    busy.value = false
  }
  return { busy, failed, runEnded, finished, act }
}
