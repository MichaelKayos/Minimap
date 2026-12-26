import { providerDecision, type NativeAnswer } from '../../shared/sessions/native-provider'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import { allowsAll, grantFor, granted, nextGrants, type NativeGrant } from '../../shared/sessions/native-grants'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import { checkedAnswer, claimReason } from './native-recovery'

type Pending = Extract<NativeSnapshot, { phase: 'active' }>['pending'][number]

interface AnswerContext {
  current(): NativeSnapshot
  refresh(snapshot: NativeSnapshot): void
  /** Ihr Stand in den Listen hat sich ohne ein Ereignis des Anbieters geändert. */
  listed(): void
  approvalAllowed(state: NativeSnapshot): boolean
  claimFolder(): Promise<NativeReply<Disposable>>
  before(run: string, action: string, proposal: Pending['change']): Promise<void>
  provider: Pick<NativeAgentProvider, 'answer'>
  /** „Alles erlauben“, wie es am Chat gespeichert ist; `set` sichert es (remote-control/57). */
  lasting: { on(): boolean; set(on: boolean): NativeReply<true> }
  /** Was Minimap selbst einmal erlaubt: Dateien einer Idee (`native-idea.ts`) und lesende Befehle. */
  unasked: { concerns(request: Pending): boolean; allowed(request: Pending): Promise<boolean> }
}

/**
 * Pro Gespräch nur eine Antwort je Anfrage. Nach jedem Warten zählt der aktuelle Lauf. Hier liegt auch die Erlaubnis
 * „Für diese Session erlauben“ (G15): nur im Speicher, bis die Session schließt, über neue Läufe hinweg. „Alles erlauben“
 * steht dagegen am Chat und gilt, bis der Nutzer es zurücknimmt.
 */
export function nativeAnswers({
  current,
  refresh,
  listed,
  approvalAllowed,
  claimFolder,
  before,
  provider,
  lasting,
  unasked
}: AnswerContext) {
  const answering = new Set<string>()
  // Anfragen, die Minimap mit „Für diese Session erlauben“ beantwortet hat, und schon einmal selbst beantwortete.
  const forSession = new Set<string>()
  const followed = new Set<string>()
  const lastingGrants = (): readonly NativeGrant[] => (lasting.on() ? [{ kind: 'all' }] : [])
  let grants = lastingGrants()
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
    if (shown.kind === 'closed') {
      forSession.clear()
      grants = lastingGrants()
    }
    return shown
  }

  // Was der Nutzer gerade selbst beantwortet, bleibt unberührt: `recheckApproval` vergleicht die Anfrage selbst.
  const untouched = ({ requestId }: Pending) => !followed.has(requestId) && !answering.has(requestId)
  const marked = (request: Pending): Pending =>
    untouched(request) && (granted(grants, request) || unasked.concerns(request))
      ? { ...request, automatic: true }
      : request

  /** Eine Anfrage, die Minimap selbst beantwortet, kommt schon mit dem Vermerk an: Sonst blitzte sie überall auf. */
  function arriving(event: NativeEvent): NativeEvent {
    return event.kind === 'requested' ? { ...event, request: marked(event.request) } : event
  }

  /** Minimap durfte oder konnte sie nicht beantworten: Jetzt ist der Nutzer dran. */
  function handOver({ requestId }: Pending) {
    const state = current()
    if (state.phase !== 'active' || !state.pending.some((item) => item.requestId === requestId && item.automatic))
      return
    const pending = state.pending.map((item) => {
      if (item.requestId !== requestId) return item
      const { automatic: _, ...asked } = item
      return asked
    })
    refresh({ ...state, pending })
    listed()
  }

  /** Weitere erlaubte Anfragen nehmen denselben Weg wie ein Klick; scheitert er, bleibt die Karte stehen. */
  function follow(state: NativeSnapshot) {
    if (state.phase !== 'active') return
    const { sessionId, runId } = state
    for (const request of state.pending) {
      const { requestId, actionId, subject } = request
      const forAll = granted(grants, request)
      if (followed.has(requestId) || !(forAll || unasked.concerns(request))) continue
      followed.add(requestId)
      const input = { sessionId, runId, requestId, actionId, subject }
      void (async () => {
        if (!forAll && !(await unasked.allowed(request))) return false
        // Ein Werkzeug ohne Namen kennt keine eigene Erlaubnis; „Alles erlauben“ gilt auch dafür.
        const decision = forAll && grantFor(request) ? 'approve-session' : 'approve'
        const result = await answer({ ...input, decision })
        // Eine zweite Antwort auf dieselbe Anfrage ist schon unterwegs und übergibt sie, falls auch sie scheitert.
        return 'value' in result || (result.reason === 'busy' && answering.has(requestId))
      })()
        .catch(() => false)
        .then((done) => done || handOver(request))
    }
  }

  /**
   * „Alles erlauben“ gilt sofort, auch für offene Anfragen; „Wieder fragen“ nimmt jede Erlaubnis zurück. Rechte und
   * Ordner prüft jede Freigabe selbst. Offene Ansichten lesen danach den neuen Stand.
   */
  function allowAll(on: boolean): NativeReply<true> {
    // Das Zurücknehmen speichert immer: Beim letzten Mal kann genau das gescheitert sein.
    if (on && allowsAll(grants)) return { value: true }
    const saved = lasting.set(on)
    // Ungespeichert gälte es nach einem Neustart nicht mehr. Das Zurücknehmen gilt trotzdem sofort.
    if (on && 'reason' in saved) return saved
    grants = lastingGrants()
    // Auch, was Minimap schon einmal selbst geprüft und dem Nutzer überlassen hat; `answering` verhindert Doppeltes.
    if (on) followed.clear()
    const state = current()
    refresh(on && state.phase === 'active' ? { ...state, pending: state.pending.map(marked) } : state)
    if (!on) return saved
    follow(current())
    return { value: true }
  }

  return {
    /** Was der Chat nach außen gibt. */
    actions: { answer, allowAll, grants: () => grants },
    arriving,
    settle,
    follow,
    reset() {
      answering.clear()
      followed.clear()
    }
  }
}
