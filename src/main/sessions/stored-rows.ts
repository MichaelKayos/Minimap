/**
 * Die Zeilen des Session-Registers in seiner Datei (sessions/102): lesen und eigene Änderungen eintragen, ohne etwas zu
 * verlieren, das diese Fassung nicht kennt.
 */
import { occupiesStart } from './starter-claim'
import type { SessionId } from '../../shared/brands'
import { readSessionRecord, withUnknown, type SessionRecord } from '../../shared/sessions/session-record'
import { asObject } from '../../shared/util/as-object'
import { recordedState, processState } from './session-owners'
import { excessSessions } from './session-retention'
import { standInOf } from './unread-records'

/** Die Zeilen eines Ordners in der Datei: gelesen, jeweils mit der Zeile selbst, und die unlesbaren. */
export interface StoredRows {
  known: Map<SessionId, { raw: unknown; row: SessionRecord }>
  unread: { raw: unknown; standIn: SessionRecord | undefined }[]
}

function storedSession(value: Record<string, unknown>, row: SessionRecord) {
  const rows = asObject(value['byEnvironment'])[row.place.environment]
  if (!Array.isArray(rows)) return
  return readSessionRecord(rows.find((item) => asObject(item)['id'] === row.id))
}

export function maySettle(next: ReturnType<typeof mergeRows>, row: SessionRecord, sequence?: number) {
  const saved = next.groups.get(row.place.environment)?.known.get(row.id)
  if (!saved || saved.row.seq !== sequence || saved.row.lifecycle !== 'ended') return false
  if (next.refused.some((r) => r.id === row.id)) return false
  const old = asObject(saved.raw)['seq']
  return typeof old !== 'number' || old <= row.seq
}

/** Unter der Profilsperre: Der gespeicherte Auftrag muss noch auf genau diese Übergabe warten. */
export function mayHandOver(groups: Map<string, StoredRows>, row: SessionRecord) {
  const saved = groups.get(row.place.environment)?.known.get(row.id)
  const before = readSessionRecord(saved?.raw)
  return (
    before?.origin.firstTurn === 'prepared' &&
    before.fence <= row.fence &&
    before.seq < row.seq &&
    saved?.row.seq === row.seq &&
    saved.row.fence === row.fence &&
    saved.row.origin.firstTurn === 'sent'
  )
}

export function starterCurrent(file: import('../ports/session-file').SessionFile, row: SessionRecord, format: number) {
  const saved = file.read()
  if (!saved.ok || saved.value?.['format'] !== format) return false
  const other = storedSession(saved.value, row)
  return (
    !!other &&
    other.fence <= row.fence &&
    !other.origin.userWritten &&
    other.origin.starter === row.origin.starter &&
    other.origin.starterRef === row.origin.starterRef
  )
}

function storedRows(root: string, items: readonly unknown[]): StoredRows {
  const rows: StoredRows = { known: new Map(), unread: [] }
  for (const raw of items) {
    const row = readSessionRecord(raw)
    if (row) rows.known.set(row.id, { raw, row })
    else rows.unread.push({ raw, standIn: standInOf(root, raw) })
  }
  return rows
}

/** Was das Register im Speicher weiß. */
interface Own {
  records: ReadonlyMap<SessionId, SessionRecord>
  /** Seit dem letzten Speichern geändert. */
  dirty: Iterable<SessionId>
  /** Stand schon in der Datei: Fehlt die Zeile dort jetzt, bleibt sie entfernt. */
  stored: ReadonlySet<SessionId>
  /** Kennungen gelöschter Sessions; ihre Zeilen gehen. */
  deleted: ReadonlySet<SessionId>
  recover(row: SessionRecord): SessionRecord
}

function readGroups(previous: unknown, { deleted, recover }: Own) {
  const groups = new Map<string, StoredRows>()
  /** Umgebungen, deren Zeilen in unbekannter Form stehen. */
  const other: Record<string, unknown> = {}
  for (const [path, items] of Object.entries(asObject(previous))) {
    if (!Array.isArray(items)) {
      other[path] = items
      continue
    }
    const group = storedRows(path, items)
    const isDeleted = (row: SessionRecord | undefined) => !!row?.backend.handles.some((id) => deleted.has(id))
    group.unread = group.unread.filter(({ standIn }) => !isDeleted(standIn))
    for (const [id, { row }] of group.known) if (isDeleted(row)) group.known.delete(id)
    for (const item of group.known.values()) item.row = recover(item.row)
    groups.set(path, group)
  }
  return { groups, other }
}

/** Eine eigene Zeile, die diese Fassung selbst nicht lesen könnte. `saved`: An ihrer Stelle steht eine lesbare. */
interface Refused {
  id: SessionId
  saved: boolean
}

/**
 * Die Zeile, wie sie in die Datei geht. Könnte diese Fassung sie nicht lesen, tritt eine lesbare an ihre Stelle, die unklar
 * ist: Ganz ohne Zeile gäbe ein Neustart die Session frei, obwohl dort noch jemand schreibt.
 */
function readable(row: SessionRecord): SessionRecord | undefined {
  const own = readSessionRecord(row)
  if (own) return own
  const standIn = standInOf(row.place.environment, row)
  if (!standIn) return undefined
  const ended = row.lifecycle === 'ended' && { lifecycle: row.lifecycle, reason: row.reason ?? 'exited' }
  return readSessionRecord({ ...standIn, holder: row.holder, ...ended })
}

function enterOwn(groups: Map<string, StoredRows>, taken: ReadonlySet<SessionId>, own: Own): Refused[] {
  const refused: Refused[] = []
  for (const id of own.dirty) {
    const known = own.records.get(id)
    const row = known && readable(known)
    if (known && !readSessionRecord(known)) refused.push({ id, saved: row !== undefined })
    // Die unlesbare Zeile gilt; eine zweite zur selben Session machte sie wieder frei.
    if (!row || row.backend.handles.some((handle) => taken.has(handle))) continue
    const path = row.place.environment
    const group = groups.get(path) ?? storedRows(path, [])
    const existing = group.known.get(id)
    if (!existing && own.stored.has(id)) continue
    group.known.set(id, { raw: existing?.raw, row: recordedState(existing?.row, row) })
    groups.set(path, group)
  }
  return refused
}

/** Die Sessions, die nach dem Speichern in der Datei stehen. Was nicht wie im Speicher dort steht, meldet `report`. */
export function savedIds(dirty: Iterable<SessionId>, refused: readonly Refused[], report: (text: string) => void) {
  for (const { id, saved } of refused) report(`${saved ? 'row-held-as-unclear' : 'row-not-saved'} ${id}`)
  const missing = new Set(refused.flatMap(({ id, saved }) => (saved ? [] : [id])))
  return Array.from(dirty).filter((id) => !missing.has(id))
}

/** Nur eigene Änderungen unter der Profilsperre eintragen. Entfernte Ordner bleiben entfernt, Unbekanntes bleibt stehen. */
export function mergeRows(previous: unknown, own: Own, claim?: SessionId) {
  const { groups, other } = readGroups(previous, own)
  const standIns = Array.from(groups.values()).flatMap(({ unread }) => unread.flatMap(({ standIn }) => standIn ?? []))
  // Erst unter der Profilsperre entscheidet sich, wer den neuen Lauf startet.
  const input = claim ? own.records.get(claim) : undefined
  const occupied =
    claim &&
    (standIns.some((row) => row.backend.handles.includes(claim)) ||
      [...groups.values()].some(
        (group) =>
          group.known.has(claim) ||
          [...group.known.values()].some(({ row }) => row.backend.handles.includes(claim) || occupiesStart(row, input))
      ))
  const refused = enterOwn(groups, new Set(standIns.flatMap(({ backend }) => backend.handles)), own)
  const removed = excessSessions(
    Array.from(groups.values()).flatMap(({ known }) => Array.from(known.values(), ({ row }) => row))
  )
  for (const row of removed) groups.get(row.place.environment)?.known.delete(row.id)
  const byEnvironment: Record<string, unknown> = { ...other }
  for (const [path, { known, unread }] of groups) {
    if (known.size + unread.length === 0) groups.delete(path)
    else
      byEnvironment[path] = [
        ...Array.from(known.values(), ({ raw, row }) => withUnknown(raw, row)),
        ...unread.map(({ raw }) => raw)
      ]
  }
  return { byEnvironment, groups, standIns, removed, refused, occupied }
}

/** Zuerst die unlesbaren: Nennt eine andere Zeile dieselbe Session, macht sie sie nicht wieder frei. */
export function restoreAll(
  data: Record<string, unknown> | undefined,
  hold: (row: SessionRecord) => void,
  restore: (row: SessionRecord) => void
) {
  const saved = Object.entries(asObject(data?.['byEnvironment'])).map(([root, items]) =>
    storedRows(root, Array.isArray(items) ? items : [])
  )
  for (const row of saved.flatMap((rows) => rows.unread)) if (row.standIn) hold(row.standIn)
  for (const { row } of saved.flatMap((rows) => [...rows.known.values()])) restore(row)
}

/** Nur die unveränderte Reservierung eines beendeten Prozesses darf weg. */
export function abandoned(file: import('../ports/session-file').SessionFile, row: SessionRecord, FORMAT: number) {
  const saved = file.read()
  if (!saved.ok || saved.value?.['format'] !== FORMAT) return false
  const prior = storedSession(saved.value, row)
  if (prior?.origin.firstTurn !== 'prepared' || prior.seq !== row.seq || prior.fence !== row.fence) return false
  return (
    prior.lifecycle === 'ended' ||
    !file.turnProcess ||
    processState(saved.value['sessionOwners'], prior, file.turnProcess) === 'ended'
  )
}
