/**
 * Entscheidungen über Konflikte im Bestand (M15, Ticket 55). Sie gehen den normalen Weg einer
 * Änderung: Vorgangs-ID, Zugriffsprüfung, Zusammenführen und eine neue Revision. Die gewählte Fassung
 * steht als gewöhnliche Änderung im Vorgang; ohne Änderung bleibt die behaltene. Hier steht nur, was
 * eine Entscheidung zusätzlich prüft und schreibt:
 *
 * - Die behaltene Fassung darf sich seit der Basis der Entscheidung nicht geändert haben; sonst
 *   `stale`, und die Oberfläche vergleicht neu. So endet eine veraltete Wahl nie als neuer Konflikt.
 * - Ablehnen zurücknehmen öffnet den Konflikt wieder, solange die behaltene Fassung seit der
 *   Entscheidung blieb; die Revision der Entscheidung schrieb diesen Eintrag dann nicht.
 */
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { WorkContextRequest } from '../../ports/work-context-store'
import { changeBase } from '../../../shared/work-contexts/entries'
import { entryAt, refuse, rowOf, titleSince } from './work-context-rows'

type Update = Extract<WorkContextRequest, { op: 'update' }>

interface Decisions {
  resolve: string[]
  reopen: string[]
  /** Die Einträge, deren Konflikt dieser Vorgang entscheidet. */
  resolving: ReadonlySet<string>
}

const conflictRow = v.object({ entryId: v.nullable(v.string()), resolved: v.nullable(v.number()) })
type ConflictRow = v.InferOutput<typeof conflictRow>
type Now = { revision: number; title: string }

/** Seit welcher Revision die heutige Fassung des Eintrags oder Titels gilt. */
function since(db: DatabaseSync, request: Update, now: Now, entryId: string | null) {
  if (entryId === null) return titleSince(db, request.id, now.title)
  return entryAt(db, request.id, entryId, now.revision)?.revision ?? 0
}

/** Die Basis, auf der der Nutzer diesen Eintrag oder Titel entschied. */
function seenBase(request: Update, entryId: string | null) {
  if (entryId === null) return request.titleBase ?? request.base
  const change = request.changes.find((item) => (item.kind === 'add' ? item.entry.id : item.id) === entryId)
  return (change && changeBase(change)) ?? request.base
}

const touches = (request: Update, entryId: string | null) =>
  entryId === null
    ? request.title !== undefined
    : request.changes.some((item) => (item.kind === 'add' ? item.entry.id : item.id) === entryId)

function checkResolve(db: DatabaseSync, request: Update, now: Now, row: ConflictRow): 'ok' | 'stale' | 'invalid' {
  if (row.resolved !== null) return 'stale'
  return since(db, request, now, row.entryId) > seenBase(request, row.entryId) ? 'stale' : 'ok'
}

function checkReopen(db: DatabaseSync, request: Update, now: Now, row: ConflictRow): 'ok' | 'stale' | 'invalid' {
  if (row.resolved === null || touches(request, row.entryId)) return 'invalid'
  return since(db, request, now, row.entryId) < row.resolved ? 'ok' : 'stale'
}

/** Prüft die Entscheidungen des Vorgangs; `invalid` für Unbekanntes oder Doppeltes, `stale` für Veraltetes. */
export function decisionsOf(db: DatabaseSync, request: Update, now: Now) {
  const resolve = request.resolve ?? []
  const reopen = request.reopen ?? []
  const resolving = new Set<string>()
  const seen = new Set<string | null>()
  const lookup = db.prepare('SELECT entryId,resolved FROM conflicts WHERE conflictId=? AND contextId=?')
  const checks = [
    ...resolve.map((conflictId) => [conflictId, checkResolve] as const),
    ...reopen.map((conflictId) => [conflictId, checkReopen] as const)
  ]
  for (const [conflictId, check] of checks) {
    const row = rowOf(conflictRow, lookup.get(conflictId, request.id))
    // Je Eintrag oder Titel höchstens eine Entscheidung je Vorgang.
    if (!row || seen.has(row.entryId)) return refuse('invalid')
    seen.add(row.entryId)
    const result = check(db, request, now, row)
    if (result !== 'ok') return refuse(result)
    if (row.entryId !== null && resolve.includes(conflictId)) resolving.add(row.entryId)
  }
  return { resolve, reopen, resolving } satisfies Decisions
}

/** Hält die Entscheidungen in derselben Transaktion fest wie die Revision `revision`. */
export function markDecisions(db: DatabaseSync, revision: number, { resolve, reopen }: Decisions) {
  const resolved = db.prepare('UPDATE conflicts SET resolved=? WHERE conflictId=?')
  for (const conflictId of resolve) resolved.run(revision, conflictId)
  const opened = db.prepare('UPDATE conflicts SET resolved=NULL WHERE conflictId=?')
  for (const conflictId of reopen) opened.run(conflictId)
}
