/**
 * Verdichtungen einer nativen Session (M15, Ticket 71; ADR 0031). Das Protokoll folgt jedem
 * angenommenen Ereignis und wird mit der Session gespeichert. Ein Auftrag geht nur auf ausdrücklichen
 * Wunsch hinaus, einmal: Er wird vor dem Senden festgehalten, ein unsicherer Ausgang wird unklar und
 * nie wiederholt. Ohne nachgewiesene Fähigkeit antwortet die Session `unsupported`; dann führt die
 * Fortsetzung in einem neuen Chat (70) weiter.
 */
import { randomUUID } from 'node:crypto'
import {
  compactionBlock,
  noteCompaction,
  openUnclear,
  refuseCompaction,
  requestCompaction,
  restoredCompactions,
  settleUnclear,
  type CompactionBlock,
  type CompactionDone,
  type CompactionLog
} from '../../shared/sessions/native-compaction'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeReason } from '../../shared/sessions/native-values'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import { pendingCompaction, type NativeEntry } from './native-store'

/** Was der Auftrag von der Session braucht. */
interface CompactionSession {
  current(): NativeSnapshot
  attached(): boolean
  resume(): Promise<NativeReply<unknown>>
  /** Kein Start, kein Binden, kein Schließen und keine Dateiänderung im Gang. */
  idle(): boolean
  /** Warum die Session nichts Neues beginnen darf, etwa weil ihr Konto im Projekt aus ist (mehrere-konten/19). */
  refusal(): { reason: NativeReason } | undefined
  save(): NativeReply<true>
}

const REASONS: Record<CompactionBlock, NativeReason> = {
  unsupported: 'unsupported',
  observer: 'busy',
  ended: 'connection-lost',
  decision: 'busy',
  running: 'busy',
  pending: 'busy',
  unclear: 'busy'
}

function compactionHistory(entry: NativeEntry, session: CompactionSession, now: () => number) {
  // Ohne Beleg bleibt der gespeicherte Auftrag offen, auch wenn Minimap beendet wird.
  // Die Anzeige kennt den unklaren Ausgang schon vor der bestätigten Wiederanbindung.
  let interrupted = pendingCompaction(entry) ? restoredCompactions(entry.compactions, now()) : undefined
  const log = (): CompactionLog => interrupted ?? entry.compactions ?? []
  function attached() {
    if (!interrupted) return
    entry.compactions = interrupted
    interrupted = undefined
  }

  // Eine Entscheidung im noch angebundenen Chat (S-53) ersetzt den offenen Auftrag
  // erst mit erfolgreicher Speicherung. Bei einem Fehler bleiben Anzeige und Sperre erhalten.
  function saveDecision(next: CompactionLog) {
    const before = entry.compactions
    entry.compactions = next
    const saved = session.save()
    if ('reason' in saved) entry.compactions = before
    else interrupted = undefined
    return saved
  }

  // Spätere Beobachtungen bleiben im Protokoll. Ein neuer Lauf oder das bestätigte Chatende
  // belegt, dass der alte Auftrag nicht mehr schreibt. Sein Ergebnis bleibt dabei ungewiss.
  function remember(next: CompactionLog, released = false) {
    const pending = entry.compactions?.find((item) => item.state === 'requested')
    if (!released && pending && next.some((item) => item.id === pending.id && item.state === 'uncertain')) {
      interrupted = next
      entry.compactions = next.map((item) => (item.id === pending.id ? pending : item))
    } else {
      interrupted = undefined
      entry.compactions = next
    }
  }

  return { log, attached, saveDecision, remember, needsResume: () => !!interrupted && !session.attached() }
}

export function nativeCompactions(
  entry: NativeEntry,
  provider: NativeAgentProvider,
  session: CompactionSession,
  now = Date.now
) {
  let requesting = false
  const { log, attached, saveDecision, remember, needsResume } = compactionHistory(entry, session, now)

  /** Führt das Protokoll nach einem angenommenen Ereignis; nennt einen neuen Abschluss. */
  function note(event: NativeEvent, previous: NativeSnapshot, next: NativeSnapshot): CompactionDone | undefined {
    const before = log()
    const step = noteCompaction(before, event, previous, next, now())
    const released = (event.kind === 'started' || event.kind === 'closed') && pendingCompaction(entry)
    if (released || step.log !== before) remember(step.log, released)
    return step.done
  }

  /** Erneut anfordern heißt: Der Nutzer hat über den unklaren Ausgang entschieden. */
  const decided = (again: boolean) => (again ? settleUnclear(log()) : log())

  async function blocked(state: NativeSnapshot, again: boolean): Promise<NativeReason | undefined> {
    const capabilities = await provider.capabilities(state.sessionId)
    if ('reason' in capabilities) return capabilities.reason
    const current = decided(again)
    const block = compactionBlock({ snapshot: state, capabilities: capabilities.value, observing: false, log: current })
    return block && REASONS[block]
  }

  async function send(compact: NonNullable<NativeAgentProvider['compact']>, retryId: string | undefined) {
    const again = retryId !== undefined
    if (!session.attached()) {
      const resumed = await session.resume()
      if ('reason' in resumed) return resumed
    }
    const refused = await blocked(session.current(), again)
    if (refused) return { reason: refused }
    // Nach dem letzten `await` noch einmal: Zwischendurch kann ein Lauf begonnen haben.
    const state = session.current()
    if (!session.idle() || !session.attached() || state.phase !== 'free') return { reason: 'busy' as const }
    // Die Zustimmung galt nur diesem Auftrag. Inzwischen kann sein Abschluss belegt sein.
    if (again && openUnclear(log())?.id !== retryId) return { reason: 'invalid' as const }
    const denied = session.refusal()
    if (denied) return denied
    const id = randomUUID()
    const saved = saveDecision(requestCompaction(decided(again), id, state.contextUsage, now()))
    if ('reason' in saved) return saved
    const reply = await compact({ sessionId: state.sessionId, requestId: id })
    if ('reason' in reply) {
      const before = log()
      const next = refuseCompaction(before, id, reply.reason, now())
      if (next !== before) {
        remember(next)
        session.save()
      }
      return reply
    }
    return { value: log() }
  }

  /**
   * Ein ausdrücklicher Auftrag des Nutzers; nichts hier wiederholt ihn. `again`: Nach einem unklaren
   * Ausgang fordert der Nutzer bewusst erneut an (S-53); ohne unklaren Ausgang ist das ungültig.
   */
  async function request(again = false): Promise<NativeReply<CompactionLog>> {
    if (!provider.compact) return { reason: 'unsupported' }
    const retryId = again ? openUnclear(log())?.id : undefined
    if (again && retryId === undefined) return { reason: 'invalid' }
    if (needsResume() || requesting || !session.idle()) return { reason: 'busy' }
    const denied = session.refusal()
    if (denied) return denied
    // Vor dem ersten `await` reserviert: Ein zweiter Klick wartet nicht, er wird abgewiesen.
    requesting = true
    try {
      const refused = await blocked(session.current(), again)
      if (refused) return { reason: refused }
      return await send(provider.compact.bind(provider), retryId)
    } finally {
      requesting = false
    }
  }

  /** Der Nutzer markiert einen unklaren Ausgang als erledigt; an den Anbieter geht nichts. */
  function done(): NativeReply<CompactionLog> {
    if (needsResume()) return { reason: 'busy' }
    const before = log()
    const next = settleUnclear(before)
    if (next === before) return { value: before }
    const saved = saveDecision(next)
    return 'reason' in saved ? saved : { value: next }
  }

  return { attached, note, request, done, list: (): NativeReply<CompactionLog> => ({ value: log() }) }
}
