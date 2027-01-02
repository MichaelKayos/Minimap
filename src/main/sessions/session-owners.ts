/** App und Autopilot teilen das Profil (ADR 0059). Nur das festgestellte Ende des
 * schreibenden Prozesses belegt den Abbruch eines fremden Einzelturns. */
import type { SessionRecord } from '../../shared/sessions/session-record'
import { asObject } from '../../shared/util/as-object'
import type { TurnProcess } from '../ports/session-file'
import type { StoredRows } from './stored-rows'

export interface ProcessProof {
  pid: number
  start: { startedAt: number; stamp: string | undefined }
}

/** Für native Chats gehört die PID zum Kern. Sein Ende beweist nicht, dass der Agent den Lauf beendet hat. */
export function processState(value: unknown, row: SessionRecord, host?: TurnProcess, local?: ProcessProof) {
  const state = processEvidence(local ?? owner(value, row), row, host)
  if (state === 'ended' && row.kind === 'native' && row.lifecycle === 'unclear') return 'unknown'
  return state
}

/** Eine wiedervergebene PID ist ein Beleg für das Ende, nie ein Ziel für ein Signal. */
function processEvidence(proof: ReturnType<typeof owner>, row: SessionRecord, host?: TurnProcess) {
  if (!host || !proof?.start) return 'unknown'
  if (row.kind === 'terminal' && proof.start.stamp && host.terminalPending?.(proof.pid, proof.start.stamp))
    return 'running'
  if (host.exited(proof.pid)) return 'ended'
  const stamp = proof.start.stamp && host.startOf?.(proof.pid, proof.start.stamp)
  if (stamp === undefined) return 'unknown'
  if (stamp !== proof.start.stamp) return 'ended'
  // Bei nativen Chats bezeichnet der Beleg den Kern, nicht einen beendbaren Kindprozess.
  return proof.pid === host.pid && row.kind === 'native' ? 'unknown' : 'running'
}
export function exitedSession(value: unknown, row: SessionRecord, host?: TurnProcess) {
  if (!host || row.kind !== 'terminal' || !row.own || row.lifecycle === 'ended') return false
  return processState(value, row, host) === 'ended'
}
export function owner(value: unknown, row: SessionRecord) {
  const group = asObject(asObject(value)[row.place.environment])
  const pid = group[row.id]
  if (typeof pid !== 'number' || !Number.isSafeInteger(pid) || pid <= 0 || pid > 0x7fffffff) return
  const { startedAt, stamp } = asObject(asObject(group['starts'])[row.id])
  if (typeof startedAt !== 'number' || !Number.isFinite(startedAt) || startedAt <= 0) return { pid }
  return { pid, start: { startedAt, stamp: typeof stamp === 'string' && stamp ? stamp : undefined } }
}

export function runningElsewhere(value: unknown, row: SessionRecord, host?: TurnProcess) {
  if (!row.origin.singleTurn || row.lifecycle === 'ended' || !host) return false
  const previous = owner(value, row)
  if (!previous) return true
  const { pid, start } = previous
  // Die eigene PID kann nur einem anderen Register dieses Starts oder einem Vorgänger gehören.
  if (pid === host.pid) return start?.startedAt === host.startedAt
  if (host.exited(pid)) return false
  const stamp = start?.stamp && host.startOf?.(pid)
  return stamp === undefined || stamp === start?.stamp
}

/**
 * Was in den Zuordnungen einer Umgebung stehen bleibt (sessions/102): alles zu ihren unlesbaren Zeilen und jedes Feld, das
 * diese Fassung nicht kennt. Die Kennung eines Prozesses ohne Zeile ist dagegen nur ein Rest.
 */
function kept(group: Record<string, unknown>, { known, unread }: StoredRows) {
  const readable = new Set<string>(known.keys())
  const held = new Set<string>(unread.flatMap(({ standIn }) => standIn?.backend.handles ?? []))
  const isKept = ([key, value]: [string, unknown]) =>
    held.has(key) || (key !== 'starts' && !readable.has(key) && typeof value !== 'number')
  return {
    owners: Object.entries(group).filter(isKept),
    starts: Object.entries(asObject(group['starts'])).filter(([id]) => held.has(id))
  }
}

/** Alte Leser finden die PID weiterhin unmittelbar unter der Session-ID. Die ergänzenden Startzeiten
 * verschwinden beim Entfernen eines Ordners mit dessen Zuordnungen. Fremde Stände nie neu datieren. */
export function turnOwners(
  previous: unknown,
  groups: ReadonlyMap<string, StoredRows>,
  fresh: (row: SessionRecord) => boolean,
  host?: TurnProcess,
  scope: 'turn' | 'session' = 'turn',
  processes?: ReadonlyMap<string, ProcessProof>
) {
  const own = host && { pid: host.pid, start: { startedAt: host.startedAt, stamp: host.startOf?.(host.pid) } }
  /** Prozess und Startzeit eines laufenden Einzelturns; eine Zuordnung in unbekannter Form sagt nur, dass es eine gibt. */
  function ownerOf(row: SessionRecord, before: Record<string, unknown>) {
    const found =
      processes?.get(row.id) ??
      owner(previous, row) ??
      (fresh(row) && (scope === 'turn' || row.kind === 'native') ? own : undefined)
    const start = asObject(before['starts'])[row.id]
    return found
      ? { pid: found.pid, start: processes?.get(row.id)?.start ?? (found.start && (start ?? found.start)) }
      : { pid: before[row.id], start }
  }
  function ownersIn(root: string, rows: StoredRows) {
    const before = asObject(asObject(previous)[root])
    const old = kept(before, rows)
    const active = new Map<string, unknown>(old.owners)
    const starts = new Map<string, unknown>(old.starts)
    for (const { row } of rows.known.values()) {
      if (
        row.lifecycle === 'ended' ||
        (scope === 'turn' ? !row.origin.singleTurn : !!row.origin.singleTurn || !row.own)
      )
        continue
      const { pid, start } = ownerOf(row, before)
      if (pid === undefined) continue
      active.set(row.id, pid)
      if (start !== undefined) starts.set(row.id, start)
    }
    if (active.size)
      return { ...Object.fromEntries(active), ...(starts.size && { starts: Object.fromEntries(starts) }) }
  }
  const roots = new Map<string, NonNullable<ReturnType<typeof ownersIn>>>()
  for (const [root, rows] of groups) {
    const active = ownersIn(root, rows)
    if (active) roots.set(root, active)
  }
  return Object.fromEntries(roots)
}

/** Eine höhere lokale Folge kann bloß einen neuen Titel bezeichnen. Ein Einzelturn
 * kann im Gegensatz zum Gespräch nie wieder aufgenommen werden. */
function latest(existing: SessionRecord | undefined, row: SessionRecord) {
  if (!existing) return row
  if (existing.fence > row.fence) return existing
  if (existing.origin.singleTurn && row.origin.singleTurn) {
    if (existing.lifecycle === 'ended' && row.lifecycle !== 'ended') return existing
    if (existing.lifecycle !== 'ended' && row.lifecycle === 'ended' && existing.seq >= row.seq)
      return { ...row, seq: existing.seq, title: existing.title }
  }
  return existing.seq > row.seq ? existing : row
}

/** Eine Übernahme durch den Nutzer geht auch bei einem neueren Schreiber nie verloren. */
export function recordedState(existing: SessionRecord | undefined, row: SessionRecord) {
  const current = latest(existing, row)
  if (existing?.origin.firstTurn === 'sent' && current.origin.firstTurn === 'prepared') return existing
  if (existing?.origin.userWritten || row.origin.userWritten)
    return { ...current, origin: { ...current.origin, userWritten: true } }
  return current
}
