/**
 * Native Verdichtung (M15, Ticket 71; D40, D41, ADR 0031). Drei Dinge bleiben getrennt: die
 * Beobachtung (der Anbieter meldet, dass er verdichtet hat), der Auftrag (der Nutzer verlangt
 * ausdrücklich eine Verdichtung) und der Abschluss (der Anbieter bestätigt genau diesen Auftrag über
 * seine `requestId`). Eine Meldung ohne passenden offenen Auftrag ist eine Beobachtung, nie ein
 * Abschluss. Minimap verdichtet nie von selbst; ein Hinweis bei einer Schwelle startet nichts.
 *
 * Ein Auftrag setzt nachgewiesene Auslösung und nachgewiesenen Abschluss voraus, sonst bleibt die
 * Fortsetzung in einem neuen Chat (70). Laufende Arbeit, offene Entscheidung, Beobachterrolle, ein
 * offener oder unklarer Auftrag sperren ihn. Abbruch, doppelte Abschlussmeldung und
 * Verbindungsabbruch lösen keinen zweiten Auftrag aus: Nichts hier sendet etwas.
 *
 * Das Protokoll hält Zeitpunkt, Herkunft und die verfügbaren Werte vor und nach der Verdichtung fest
 * und übersteht den Neustart. Fehlt die Folgemessung, bleibt sie unbekannt.
 */
import * as v from 'valibot'
import { contextUsage } from './native-context-usage'
import type { NativeCapabilities } from './native-provider'
import type { NativeEvent, NativeSnapshot } from './native-session'
import { identifier, runId } from './native-values'

const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
/** Wer die Verdichtung auslöste: der Anbieter von sich aus oder ein Auftrag des Nutzers über Minimap. */
const COMPACTION_TRIGGERS = ['provider', 'requested'] as const
/** `requested` ist ein offener Auftrag; `uncertain` ein Ausgang, den niemand bestätigt hat. */
const COMPACTION_STATES = ['requested', 'completed', 'interrupted', 'failed', 'uncertain', 'refused'] as const
/** So viele Einträge behält das Protokoll je Session; ältere fallen weg. */
export const COMPACTION_LOG_LIMIT = 50

const compactionRecord = v.strictObject({
  id: identifier,
  trigger: v.picklist(COMPACTION_TRIGGERS),
  state: v.picklist(COMPACTION_STATES),
  runId: v.optional(runId),
  /** Zeitpunkt des Auftrags oder der Beobachtung. */
  at: stamp,
  settled: v.optional(stamp),
  before: v.optional(contextUsage),
  after: v.optional(contextUsage),
  /**
   * Nach einem unklaren Ausgang: Der Nutzer hat entschieden (als erledigt markiert oder erneut
   * angefordert). Nichts gibt die Sperre von selbst frei (S-53).
   */
  cleared: v.optional(v.literal(true))
})
export type CompactionRecord = v.InferOutput<typeof compactionRecord>
export const compactionLog = v.pipe(v.array(compactionRecord), v.maxLength(COMPACTION_LOG_LIMIT))
// Nie verändert: Jede Funktion hier liefert ein neues Protokoll.
export type CompactionLog = CompactionRecord[]

type Level = 'confirmed' | 'unconfirmed' | 'unsupported'
interface CompactionSupport {
  observe: Level
  request: Level
  completion: Level
}
/** Was der Anbieter nachweislich kann; eine fehlende Angabe ist `unsupported`. */
export function compactionSupport(capabilities: NativeCapabilities | undefined): CompactionSupport {
  const features = capabilities?.features ?? {}
  return {
    observe: features['compaction-observe'] ?? 'unsupported',
    request: features['compaction-request'] ?? 'unsupported',
    completion: features['compaction-completion'] ?? 'unsupported'
  }
}

/** Warum der native Auftrag gerade nicht geht, als geschlossene Menge. */
export type CompactionBlock = 'unsupported' | 'observer' | 'ended' | 'decision' | 'running' | 'pending' | 'unclear'

interface GateInput {
  snapshot: NativeSnapshot
  capabilities: NativeCapabilities | undefined
  observing: boolean
  log: CompactionLog
}
/**
 * Ob ein Auftrag zur Verdichtung jetzt zulässig ist. Ohne nachgewiesene Auslösung und ohne
 * korrelierten Abschluss gibt es keinen Auftrag (dann führt nur die Fortsetzung weiter).
 */
export function compactionBlock({ snapshot, capabilities, observing, log }: GateInput): CompactionBlock | undefined {
  const support = compactionSupport(capabilities)
  if (support.request !== 'confirmed' || support.completion !== 'confirmed') return 'unsupported'
  if (observing) return 'observer'
  if (snapshot.phase === 'ended') return 'ended'
  if (snapshot.phase === 'active') return snapshot.pending.length ? 'decision' : 'running'
  const open = log.findLast(outstanding)
  if (open?.state === 'requested') return 'pending'
  if (open) return 'unclear'
  return undefined
}

/** Ein Abschluss, der neu ins Protokoll kam; die Erfassung der Arbeitsstände prüft danach den Stand. */
export interface CompactionDone {
  kind: 'compaction'
  sessionId: NativeSnapshot['sessionId']
  compactionId: string
  trigger: CompactionRecord['trigger']
  runId?: CompactionRecord['runId']
}

interface Step {
  log: CompactionLog
  done?: CompactionDone
}

// Spätere Beobachtungen des Anbieters entscheiden keinen früheren Auftrag.
function outstanding(record: CompactionRecord) {
  return record.state === 'requested' || (record.state === 'uncertain' && !record.cleared)
}

function keep(log: CompactionLog): CompactionLog {
  if (log.length <= COMPACTION_LOG_LIMIT) return log
  const oldest = log[0]!
  return outstanding(oldest) ? [oldest, ...log.slice(1 - COMPACTION_LOG_LIMIT)] : log.slice(-COMPACTION_LOG_LIMIT)
}
const replace = (log: CompactionLog, record: CompactionRecord) =>
  log.map((item) => (item.id === record.id ? record : item))
const doneOf = (sessionId: NativeSnapshot['sessionId'], record: CompactionRecord): CompactionDone => ({
  kind: 'compaction',
  sessionId,
  compactionId: record.id,
  trigger: record.trigger,
  ...(record.runId !== undefined && { runId: record.runId })
})

type Compacted = Extract<NativeEvent, { kind: 'compacted' }>

/** Eine zweite Meldung derselben Verdichtung: dieselbe Ausführung und noch keine Messung dazwischen. */
function repeated(log: CompactionLog, event: Compacted) {
  const latest = log.at(-1)
  return latest?.state === 'completed' && !latest.after && latest.runId === event.runId
}

function observed(log: CompactionLog, event: Compacted, previous: NativeSnapshot, at: number): Step {
  if (event.outcome === 'completed' && repeated(log, event)) return { log }
  const record: CompactionRecord = {
    id: `observed-${event.sequence}`,
    trigger: 'provider',
    state: event.outcome,
    at,
    settled: at,
    ...(event.runId !== undefined && { runId: event.runId }),
    ...(previous.contextUsage && { before: previous.contextUsage })
  }
  const step: Step = { log: keep([...log, record]) }
  return event.outcome === 'completed' ? { ...step, done: doneOf(previous.sessionId, record) } : step
}

function compacted(log: CompactionLog, event: Compacted, previous: NativeSnapshot, at: number): Step {
  const own = event.requestId === undefined ? undefined : log.find((item) => item.id === event.requestId)
  if (!own || own.trigger !== 'requested') return observed(log, event, previous, at)
  // Auch eine späte Antwort klärt den Auftrag mit derselben Kennung. Nach einer Entscheidung
  // des Nutzers bleibt sie eine Beobachtung und ändert keinen nachfolgenden Auftrag.
  if (own.state === 'completed') return { log }
  if (!outstanding(own)) return observed(log, event, previous, at)
  const record: CompactionRecord = {
    ...own,
    state: event.outcome,
    settled: at,
    ...(event.runId !== undefined && { runId: event.runId })
  }
  const next = replace(log, record)
  return event.outcome === 'completed' ? { log: next, done: doneOf(previous.sessionId, record) } : { log: next }
}

/** Ein offener Auftrag, dessen Ausgang niemand mehr bestätigen kann. */
function unsettled(log: CompactionLog, at: number): CompactionLog {
  const open = log.find((item) => item.state === 'requested')
  return open ? replace(log, { ...open, state: 'uncertain', settled: at }) : log
}

/**
 * Das Protokoll nach einem angenommenen Ereignis. `previous` ist der Stand davor, `next` danach.
 * Eine Folgemessung gehört zur jüngsten abgeschlossenen Verdichtung ohne eigene; ein neuer Lauf oder
 * das Ende der Verbindung macht einen offenen Auftrag unklar, ohne ihn zu wiederholen.
 */
export function noteCompaction(
  log: CompactionLog,
  event: NativeEvent,
  previous: NativeSnapshot,
  next: NativeSnapshot,
  at: number
): Step {
  if (event.kind === 'compacted') return compacted(log, event, previous, at)
  const latest = log.at(-1)
  if (event.kind === 'context-usage') {
    if (latest?.state !== 'completed' || latest.after || !next.contextUsage) return { log }
    return { log: replace(log, { ...latest, after: next.contextUsage }) }
  }
  if (event.kind === 'started' || event.kind === 'connection-lost' || event.kind === 'closed')
    return { log: unsettled(log, at) }
  return { log }
}

/** Der jüngste unklare Ausgang, über den der Nutzer noch nicht entschieden hat. */
export const openUnclear = (log: CompactionLog): CompactionRecord | undefined => {
  const open = log.findLast(outstanding)
  return open?.state === 'uncertain' ? open : undefined
}

/** Die Entscheidung des Nutzers über einen unklaren Ausgang; ohne offenen bleibt das Protokoll gleich. */
export function settleUnclear(log: CompactionLog): CompactionLog {
  const open = openUnclear(log)
  return open ? replace(log, { ...open, cleared: true }) : log
}

/** Ein neuer Auftrag mit den Werten davor; er bleibt offen, bis der Anbieter genau ihn bestätigt. */
export function requestCompaction(
  log: CompactionLog,
  id: string,
  before: NativeSnapshot['contextUsage'],
  at: number
): CompactionLog {
  return keep([...log, { id, trigger: 'requested', state: 'requested', at, ...(before && { before }) }])
}

/** Antworten, nach denen der Anbieter den Auftrag erhalten haben kann. */
const UNCLEAR_REPLIES: ReadonlySet<string> = new Set(['unclear', 'timeout', 'connection-lost', 'canceled'])

/** Der Anbieter nahm den Auftrag nicht an: abgelehnt oder, wenn das nicht sicher ist, unklar. */
export function refuseCompaction(log: CompactionLog, id: string, reason: string, at: number): CompactionLog {
  const own = log.find((item) => item.id === id)
  if (!own || own.state !== 'requested') return log
  return replace(log, { ...own, state: UNCLEAR_REPLIES.has(reason) ? 'uncertain' : 'refused', settled: at })
}

/** Nach einem Neustart bestätigt niemand mehr einen offenen Auftrag: Er wird unklar, nicht wiederholt. */
export function restoredCompactions(log: CompactionLog | undefined, at: number): CompactionLog | undefined {
  return log && unsettled(log, at)
}
