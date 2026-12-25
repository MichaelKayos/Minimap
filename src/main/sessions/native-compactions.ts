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
  settleUnclear,
  type CompactionBlock,
  type CompactionDone,
  type CompactionLog
} from '../../shared/sessions/native-compaction'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeReason } from '../../shared/sessions/native-values'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { NativeEntry } from './native-store'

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

export function nativeCompactions(
  entry: NativeEntry,
  provider: NativeAgentProvider,
  session: CompactionSession,
  now = Date.now
) {
  let requesting = false
  const log = (): CompactionLog => entry.compactions ?? []

  /** Führt das Protokoll nach einem angenommenen Ereignis; nennt einen neuen Abschluss. */
  function note(event: NativeEvent, previous: NativeSnapshot, next: NativeSnapshot): CompactionDone | undefined {
    const step = noteCompaction(log(), event, previous, next, now())
    if (step.log !== log()) entry.compactions = step.log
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

  async function send(compact: NonNullable<NativeAgentProvider['compact']>, again: boolean) {
    if (!session.attached()) {
      const resumed = await session.resume()
      if ('reason' in resumed) return resumed
    }
    const refused = await blocked(session.current(), again)
    if (refused) return { reason: refused }
    // Nach dem letzten `await` noch einmal: Zwischendurch kann ein Lauf begonnen haben.
    const state = session.current()
    if (!session.idle() || !session.attached() || state.phase !== 'free') return { reason: 'busy' as const }
    const id = randomUUID()
    const before = log()
    entry.compactions = requestCompaction(decided(again), id, state.contextUsage, now())
    const saved = session.save()
    if ('reason' in saved) {
      entry.compactions = before
      return saved
    }
    const reply = await compact({ sessionId: state.sessionId, requestId: id })
    if ('reason' in reply) {
      entry.compactions = refuseCompaction(log(), id, reply.reason, now())
      session.save()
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
    if (again && !openUnclear(log())) return { reason: 'invalid' }
    if (requesting || !session.idle()) return { reason: 'busy' }
    const denied = session.refusal()
    if (denied) return denied
    // Vor dem ersten `await` reserviert: Ein zweiter Klick wartet nicht, er wird abgewiesen.
    requesting = true
    try {
      const refused = await blocked(session.current(), again)
      if (refused) return { reason: refused }
      return await send(provider.compact.bind(provider), again)
    } finally {
      requesting = false
    }
  }

  /** Der Nutzer markiert einen unklaren Ausgang als erledigt; an den Anbieter geht nichts. */
  function done(): NativeReply<CompactionLog> {
    const before = log()
    const next = settleUnclear(before)
    if (next === before) return { value: before }
    entry.compactions = next
    const saved = session.save()
    if ('reason' in saved) {
      entry.compactions = before
      return saved
    }
    return { value: next }
  }

  return { note, request, done, list: (): NativeReply<CompactionLog> => ({ value: log() }) }
}
