import { providerDecision, type NativeAnswer } from '../../shared/sessions/native-provider'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import {
  allowsAll,
  givenBy,
  grantFor,
  granted,
  nextGrants,
  type NativeGrant
} from '../../shared/sessions/native-grants'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { Disposable } from '../ports/disposable'
import { nativeAsks, type AskOutcome, type OwnAsk } from './native-asks'
import { checkedAnswer, claimReason } from './native-recovery'

type Reply = Promise<NativeReply<true>>
/** Eine Antwort, die unterwegs oder angenommen ist; ihr Ende meldet der Anbieter erst mit dem Werkzeug. */
interface Sent {
  input: NativeAnswer
  result: Reply
}

const textOf = (input: NativeAnswer) => (input.decision === 'reply' ? input.text : undefined)
const sameAnswer = (one: NativeAnswer, other: NativeAnswer) =>
  one.decision === other.decision && textOf(one) === textOf(other)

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
  lasting: { on(): boolean; by(): string | undefined; set(on: boolean, by?: string): NativeReply<true> }
  /** Merkt am Chat, dass Minimap in diesem Lauf ablehnte, weil niemand antworten konnte (remote-control/151). */
  unanswered(run: string): void
  /** Was Minimap selbst einmal erlaubt: Dateien einer Idee (`native-idea.ts`) und lesende Befehle. */
  unasked: { concerns(request: Pending): boolean; allowed(request: Pending): Promise<boolean> }
  /** Was trotz jeder Erlaubnis einzeln gefragt wird: Dateien mit Zugangsdaten (remote-control/370). */
  singly: { concerns(request: Pending): boolean; needed(request: Pending): Promise<boolean> }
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
  unanswered,
  unasked,
  singly
}: AnswerContext) {
  const answering = new Map<string, Sent>()
  const asks = nativeAsks(current, (snapshot) => {
    refresh(snapshot)
    listed()
  })
  // Anfragen, die jemand mit „Für diese Session erlauben“ beantwortet hat, je mit seinem Gerät, und schon einmal selbst beantwortete.
  const forSession = new Map<string, string | undefined>()
  const followed = new Set<string>()
  /** Wie oft „Wieder fragen“ alles zurücknahm: Was davor begann, legt danach keine Erlaubnis mehr an. */
  let takenBack = 0
  const lastingGrants = (): readonly NativeGrant[] => (lasting.on() ? [givenBy({ kind: 'all' }, lasting.by())] : [])
  let grants = lastingGrants()
  /** Kann gerade niemand antworten? */
  let unattended = () => false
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

  /** `by`: das gekoppelte Gerät, das antwortet; am Rechner keines. */
  async function answer(input: NativeAnswer, stillAllowed: () => boolean = () => true, by?: string): Reply {
    const checked = checkedAnswer(current(), input)
    if ('reason' in checked) return checked
    if (asks.owns(input.requestId)) return answerOwn(input, stillAllowed, by)
    // Auch nach der RPC-Antwort bis zum bestätigten Ende nicht wiederholen: Dieselbe Antwort noch einmal, etwa ein
    // Doppeltipp, teilt ihr Ergebnis, eine andere kommt zu spät (remote-control/364).
    const sent = answering.get(input.requestId)
    if (sent) {
      if (!sameAnswer(sent.input, input)) return { reason: 'busy' }
      return stillAllowed() ? sent.result : { reason: 'permission-required' }
    }
    // Vorgemerkt, bevor `send` beginnt: Schon dessen erste Schritte fragen, was unterwegs ist.
    const result = Promise.resolve().then(() => send(input, checked.value, stillAllowed, by))
    answering.set(input.requestId, { input, result })
    return result
  }

  async function send(input: NativeAnswer, pending: Pending, stillAllowed: () => boolean, by?: string): Reply {
    const era = takenBack
    if (input.decision === 'approve' || input.decision === 'approve-session') {
      const approved = await approvable(input, pending)
      if ('reason' in approved) {
        answering.delete(input.requestId)
        declineOpen()
        return approved
      }
    }
    if (!stillAllowed()) {
      answering.delete(input.requestId)
      declineOpen()
      return { reason: 'permission-required' }
    }
    // Vor dem Versand vormerken: Das bestätigte Ende kann vor der Antwort des Aufrufs eintreffen.
    if (input.decision === 'approve-session' && era === takenBack) forSession.set(input.requestId, by)
    const result = await provider.answer(providerDecision(input))
    if ('reason' in result) forSession.delete(input.requestId)
    else answered(input.requestId)
    return result
  }

  /** Der Agent hat die Antwort, das Werkzeug läuft noch: Dem Nutzer stellt sich die Anfrage nicht mehr. */
  function answered(requestId: string) {
    const state = current()
    if (state.phase !== 'active' || !state.pending.some((item) => item.requestId === requestId && !item.automatic))
      return
    refresh({
      ...state,
      pending: state.pending.map((item) => (item.requestId === requestId ? { ...item, automatic: true } : item))
    })
    listed()
  }

  /** Minimaps eigene Frage beantwortet kein Anbieter; das Recht dazu ist dasselbe. */
  function answerOwn(input: NativeAnswer, stillAllowed: () => boolean, by?: string): NativeReply<true> {
    if (!stillAllowed()) return { reason: 'permission-required' }
    if (input.decision === 'approve' && !approvalAllowed(current())) return { reason: 'permission-required' }
    asks.answer(input, by)
    return { value: true }
  }

  /** Fragt den Nutzer im laufenden Auftrag; unter „Alles erlauben“ entfällt die Frage, außer der nach Ereignissen. */
  async function ask(kind: OwnAsk, subject: string, heard?: (by: string | undefined) => void): Promise<AskOutcome> {
    const state = current()
    if (granted(grants, { kind, subject }) && approvalAllowed(state)) return 'approved'
    if (state.phase !== 'active' || !unattended()) return asks.ask(kind, subject, heard)
    unanswered(state.runId)
    return 'declined'
  }

  /** Kann niemand mehr antworten, lehnt Minimap ab, was es nicht selbst erlaubt; erlaubt wird dadurch nie etwas. */
  function declineOpen() {
    const state = current()
    if (state.phase !== 'active' || state.control || !unattended()) return
    const { sessionId, runId } = state
    for (const { requestId, actionId, subject, automatic } of state.pending) {
      if (automatic || answering.has(requestId)) continue
      unanswered(runId)
      void answer({ sessionId, runId, requestId, actionId, subject, decision: 'deny' }).catch(() => undefined)
    }
  }

  /**
   * Das bestätigte Ende einer Anfrage trägt die Entscheidung, die Minimap geschickt hat; ein „approve-session“ ohne
   * eigene Antwort zählt nur als einfache Freigabe. Danach gilt der neue Stand der Erlaubnisse.
   */
  function settle(state: NativeSnapshot, event: NativeEvent): NativeEvent {
    let shown = event
    let by: string | undefined
    if (event.kind === 'resolved' && (event.decision === 'approve' || event.decision === 'approve-session')) {
      by = forSession.get(event.requestId)
      const decision = forSession.delete(event.requestId) ? 'approve-session' : 'approve'
      if (decision !== event.decision) shown = { ...event, decision }
    }
    grants = nextGrants(grants, state, shown, by)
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
    declineOpen()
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
        // Hat der Nutzer sie schon selbst beantwortet und das Werkzeug läuft noch, bleibt es dabei.
        if (singly.concerns(request) && (await singly.needed(request))) return answering.has(requestId)
        // Während des Nachsehens kann der Nutzer die Erlaubnis zurückgenommen haben.
        if (forAll && !granted(grants, request)) return false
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
    declineOpen()
  }

  /**
   * „Alles erlauben“ gilt sofort, auch für offene Anfragen; „Wieder fragen“ nimmt jede Erlaubnis zurück. Rechte und
   * Ordner prüft jede Freigabe selbst. Offene Ansichten lesen danach den neuen Stand.
   */
  function allowAll(on: boolean, by?: string): NativeReply<true> {
    // Das Zurücknehmen speichert immer: Beim letzten Mal kann genau das gescheitert sein.
    // Bestätigt ein anderes Gerät oder der Rechner noch einmal, steht die Erlaubnis danach dort (remote-control/398).
    if (on && allowsAll(grants) && lasting.by() === by) return { value: true }
    const saved = lasting.set(on, by)
    // Ungespeichert gälte es nach einem Neustart nicht mehr. Das Zurücknehmen gilt trotzdem sofort.
    if (on && 'reason' in saved) return saved
    grants = lastingGrants()
    // Auch, was Minimap schon einmal selbst geprüft und dem Nutzer überlassen hat; `answering` verhindert Doppeltes.
    if (on) followed.clear()
    else {
      // Ein Werkzeug, das noch läuft, endet erst jetzt; sein bestätigtes Ende brächte die Erlaubnis sonst zurück.
      forSession.clear()
      takenBack++
    }
    const state = current()
    refresh(on && state.phase === 'active' ? { ...state, pending: state.pending.map(marked) } : state)
    if (!on) return saved
    follow(current())
    return { value: true }
  }

  function reset() {
    asks.withdraw()
    answering.clear()
    followed.clear()
  }

  return {
    /** Was der Chat nach außen gibt. */
    actions: {
      answer,
      allowAll,
      ask,
      grants: () => grants,
      /** `alone`: ob gerade niemand antworten kann; gilt ab jetzt, auch für offene Anfragen. */
      unattend(alone: () => boolean) {
        unattended = alone
        declineOpen()
      }
    },
    /** Vor dem Ende des Auftrags: Offene eigene Fragen hielten es auf. */
    withdraw: asks.withdraw,
    arriving,
    settle,
    follow,
    reset,
    /** Der Lauf ist nach einem Abriss wieder da: Seine offenen Anfragen sind neu. */
    recovered(snapshot: NativeSnapshot) {
      reset()
      // Was vorher beantwortet war, ist nicht belegt: Der Nutzer sieht jede offene Anfrage wieder.
      refresh(
        snapshot.phase === 'active'
          ? { ...snapshot, pending: snapshot.pending.map(({ automatic: _, ...asked }) => asked) }
          : snapshot
      )
      declineOpen()
    }
  }
}
