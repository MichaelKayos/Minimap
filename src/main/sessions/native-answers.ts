import type { NativeAnswer } from '../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import { checkedAnswer, claimReason } from './native-recovery'

interface AnswerContext {
  current(): NativeSnapshot
  approvalAllowed(state: NativeSnapshot): boolean
  claimFolder(): Promise<NativeReply<Disposable>>
  before(
    run: string,
    action: string,
    proposal: Extract<NativeSnapshot, { phase: 'active' }>['pending'][number]['change']
  ): Promise<void>
  provider: Pick<NativeAgentProvider, 'answer'>
}

/** Pro Gespräch nur eine Antwort je Anfrage. Nach jedem Warten zählt der aktuelle Lauf. */
export function nativeAnswers({ current, approvalAllowed, claimFolder, before, provider }: AnswerContext) {
  const answering = new Set<string>()
  function recheckApproval(
    input: NativeAnswer,
    pending: Extract<NativeSnapshot, { phase: 'active' }>['pending'][number]
  ): 'expired' | 'wrong-request' | 'permission-required' | undefined {
    const latest = current()
    const again = checkedAnswer(latest, input)
    if ('reason' in again) return again.reason === 'expired' ? 'expired' : 'wrong-request'
    if (again.value !== pending) return 'wrong-request'
    if (!approvalAllowed(latest)) return 'permission-required'
  }

  async function answer(input: NativeAnswer): Promise<NativeReply<true>> {
    const checked = checkedAnswer(current(), input)
    if ('reason' in checked) return checked
    const pending = checked.value
    if (answering.has(input.requestId)) return { reason: 'busy' }
    answering.add(input.requestId)
    // Auch nach der RPC-Antwort bis zum bestätigten Ende nicht wiederholen.
    if (input.decision === 'approve') {
      if (!approvalAllowed(current())) {
        answering.delete(input.requestId)
        return { reason: 'permission-required' }
      }
      const checkedFolder = await claimFolder()
      if ('reason' in checkedFolder) {
        answering.delete(input.requestId)
        return { reason: claimReason(checkedFolder.reason) }
      }
      try {
        if (pending.kind === 'file') await before(input.runId, input.actionId, pending.change)
      } finally {
        checkedFolder.value.dispose()
      }
      const reason = recheckApproval(input, pending)
      if (reason) {
        answering.delete(input.requestId)
        return { reason }
      }
    }
    return provider.answer(input)
  }
  return { answer, reset: () => answering.clear() }
}
