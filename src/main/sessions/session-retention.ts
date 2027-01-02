import type { SessionRecord } from '../../shared/sessions/session-record'

// Begrenzt wird die Übersicht, niemals ein Gespräch oder die Alias-Kette. Eigene Chats bleiben, bis der Nutzer sie löscht
// (sessions/104); die Grenze gilt für gefundene fremde Sessions und beendete Shells.
// Alte Listeneinträge bekommen beim erneuten Einlesen kein neues Abschlussdatum.
const MAX_FINISHED = 500
const MAX_SINGLE_TURNS = 100

/** Nur gefundene Sessions und Shells. Was ohne Klick startete, ist eigen, auch wenn die Liste es zuerst nannte. */
const isLimited = ({ kind, own, origin }: SessionRecord) =>
  kind === 'shell' || (kind === 'terminal' && own === false && !origin.automatic)

const time = (row: SessionRecord) => (row.holder === 'external' ? row.createdAt : row.updatedAt)
function finished(rows: Iterable<SessionRecord>) {
  const candidates = Array.from(rows).filter(
    (row) => row.lifecycle === 'ended' && !row.writer && !row.observers.length && row.backend.handles.length === 1
  )
  return candidates.sort((a, b) => time(b) - time(a) || b.seq - a.seq)
}

export function excessSessions(rows: Iterable<SessionRecord>) {
  const ordered = finished(rows)
  return [
    ...ordered.filter((row) => !row.origin.singleTurn && isLimited(row)).slice(MAX_FINISHED),
    ...ordered.filter((row) => row.origin.singleTurn).slice(MAX_SINGLE_TURNS)
  ]
}

export function retentionFloor(rows: Iterable<SessionRecord>) {
  const oldest = finished(rows).filter((row) => !row.origin.singleTurn && isLimited(row))[MAX_FINISHED - 1]
  return oldest ? time(oldest) : -1
}

export function savedFence(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
}

export function endedOrigin(row: SessionRecord) {
  if (!row.origin.catalogStart) return row.origin
  const { catalogStart: _started, ...origin } = row.origin
  return origin
}

export function afterRestart(record: SessionRecord): SessionRecord {
  const empty = { ...record, observers: [], writer: null }
  if (record.lifecycle === 'ended') return { ...empty, origin: endedOrigin(record) }
  // Kein Gespräch und kein Prozess, an den sich der neue Kern wieder anschließen kann.
  if (record.origin.singleTurn === 'autopilot' && record.origin.starter === 'autopilot')
    return { ...empty, lifecycle: 'unclear', activity: 'unknown', reason: 'connection-lost' }
  if (record.origin.singleTurn)
    return { ...empty, origin: endedOrigin(record), lifecycle: 'ended', activity: 'free', reason: 'connection-lost' }
  if (record.lifecycle === 'lost' || record.lifecycle === 'unclear') return empty
  const native =
    record.kind === 'native' && (record.writer || record.activity === 'running' || record.activity === 'needs-you')
  return {
    ...empty,
    activity: 'unknown',
    lifecycle:
      native || record.backend.terminalId || (record.kind === 'terminal' && record.lifecycle === 'starting')
        ? 'unclear'
        : 'unreconciled',
    ...(native && { reason: 'connection-lost' as const })
  }
}
