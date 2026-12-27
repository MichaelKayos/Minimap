import { providerDecision, type NativeAnswer } from '../../shared/sessions/native-provider'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import { granted, nextGrants, type NativeGrant } from '../../shared/sessions/native-grants'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import { checkedAnswer, claimReason } from './native-recovery'

type Pending = Extract<NativeSnapshot, { phase: 'active' }>['pending'][number]

interface AnswerContext {
  current(): NativeSnapshot
  approvalAllowed(state: NativeSnapshot): boolean
  claimFolder(): Promise<NativeReply<Disposable>>
  before(run: string, action: string, proposal: Pending['change']): Promise<void>
  provider: Pick<NativeAgentProvider, 'answer'>
}

/**
 * Pro Gespräch nur eine Antwort je Anfrage. Nach jedem Warten zählt der aktuelle Lauf. Hier liegt auch die Erlaubnis
 * „Für diese Session erlauben“ (G15): nur im Speicher, bis die Session schließt, über neue Läufe hinweg.
 */
export function nativeAnswers({ current, approvalAllowed, claimFolder, before, provider }: AnswerContext) {
  const answering = new Set<string>()
  // Anfragen, die Minimap mit „Für diese Session erlauben“ beantwortet hat, und schon einmal selbst beantwortete.
  const forSession = new Set<string>()
  const followed = new Set<string>()
  let grants: readonly NativeGrant[] = []
  function recheckApproval(
    input: NativeAnswer,
    pending: Pending
  ): 'expired' | 'wrong-request' | 'permission-required' | undefined {
    const latest = current()
    const again = checkedAnswer(latest, input)
    if ('reason' in again) return again.reason === 'expired' ? 'expired' : 'wrong-request'
    if (again.value !== pending) return 'wrong-request'
    if (!approvalAllowed(latest)) return 'permission-required'
  }

  /** Die Prüfungen jeder Freigabe, ob geklickt oder aus der Erlaubnis der Session: Rechte, Ordner, Ausgangsstand. */
  async function approvable(input: NativeAnswer, pending: Pending): Promise<NativeReply<true>> {
    if (!approvalAllowed(current())) return { reason: 'permission-required' }
    const checkedFolder = await claimFolder()
    if ('reason' in checkedFolder) return { reason: claimReason(checkedFolder.reason) }
    try {
      if (pending.kind === 'file') await before(input.runId, input.actionId, pending.change)
    } finally {
      checkedFolder.value.dispose()
    }
    const reason = recheckApproval(input, pending)
    return reason ? { reason } : { value: true }
  }

  async function answer(input: NativeAnswer, stillAllowed: () => boolean = () => true): Promise<NativeReply<true>> {
    const checked = checkedAnswer(current(), input)
    if ('reason' in checked) return checked
    if (answering.has(input.requestId)) return { reason: 'busy' }
    answering.add(input.requestId)
    // Auch nach der RPC-Antwort bis zum bestätigten Ende nicht wiederholen.
    if (input.decision === 'approve' || input.decision === 'approve-session') {
      const approved = await approvable(input, checked.value)
      if ('reason' in approved) {
        answering.delete(input.requestId)
        return approved
      }
    }
    if (!stillAllowed()) {
      answering.delete(input.requestId)
      return { reason: 'permission-required' }
    }
    // Vor dem Versand vormerken: Das bestätigte Ende kann vor der Antwort des Aufrufs eintreffen.
    if (input.decision === 'approve-session') forSession.add(input.requestId)
    const result = await provider.answer(providerDecision(input))
    if ('reason' in result) forSession.delete(input.requestId)
    return result
  }

  /**
   * Das bestätigte Ende einer Anfrage trägt die Entscheidung, die Minimap geschickt hat; ein „approve-session“ ohne
   * eigene Antwort zählt nur als einfache Freigabe. Danach gilt der neue Stand der Erlaubnisse.
   */
  function settle(state: NativeSnapshot, event: NativeEvent): NativeEvent {
    let shown = event
    if (event.kind === 'resolved' && (event.decision === 'approve' || event.decision === 'approve-session')) {
      const decision = forSession.delete(event.requestId) ? 'approve-session' : 'approve'
      if (decision !== event.decision) shown = { ...event, decision }
    }
    grants = nextGrants(grants, state, shown)
    if (shown.kind === 'closed') forSession.clear()
    return shown
  }

  /** Weitere erlaubte Anfragen nehmen denselben Weg wie ein Klick; scheitert er, bleibt die Karte stehen. */
  function follow(state: NativeSnapshot) {
    if (state.phase !== 'active' || !grants.length) return
    const { sessionId, runId } = state
    for (const { requestId, actionId, subject, kind, tool, serverEntry } of state.pending) {
      // Ein Werkzeug nur mit seinem Namen (ollama-integration/11) und dem Eintrag seines Servers (G35).
      if (followed.has(requestId) || !granted(grants, { kind, tool, serverEntry })) continue
      followed.add(requestId)
      void answer({ sessionId, runId, requestId, actionId, subject, decision: 'approve-session' }).catch(
        () => undefined
      )
    }
  }

  return {
    answer,
    settle,
    follow,
    grants: () => grants,
    reset() {
      answering.clear()
      followed.clear()
    }
  }
}
