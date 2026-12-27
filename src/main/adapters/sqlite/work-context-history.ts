/**
 * Versionen im Bestand der Arbeitsstände (M15, Ticket 56): Meilensteine, Vergleich zweier Fassungen
 * und Wiederherstellung. Jeder Zugriff prüft den Empfänger mit den heutigen Rechten (D25); beide
 * Fassungen eines Vergleichs und die wiederherzustellenden Einträge werden danach gefiltert.
 *
 * Wiederherstellen schreibt nichts selbst: Es berechnet aus der früheren Fassung und der Basis, die
 * der Nutzer vor sich hatte, gewöhnliche Änderungen und schickt sie durch `update` (Rechte,
 * Vorgangs-ID, Zusammenführen, neue Revision). Beide Fassungen sind unveränderlich; dieselbe
 * Anfrage ergibt also denselben Vorgang, und eine Wiederholung liefert das vorhandene Ergebnis.
 */
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { WorkContextRequest } from '../../ports/work-context-store'
import { isWhole, restoreChanges, selects, type RestoreCandidate } from '../../../shared/work-contexts/history'
import { transaction } from './work-context-schema'
import { entryAt, nextGeneration, read, refuse, revisionOf, rowOf } from './work-context-rows'
import { exists, guardContext, visibleContent } from './work-context-access'
import { update } from './work-context-writes'

type Op<K> = Extract<WorkContextRequest, { op: K }>

const userOnly = { reason: 'denied', cause: 'user-only' } as const

function milestonesOf(db: DatabaseSync, id: string) {
  return db.prepare('SELECT revision,name,created FROM milestones WHERE contextId=? ORDER BY revision').all(id)
}

export function milestones(db: DatabaseSync, { projectId, id, as }: Op<'milestones'>) {
  if (!exists(db, projectId, id)) return refuse('not-found')
  return guardContext(db, id, as, 'milestone') ?? milestonesOf(db, id)
}

/** Benennt eine Revision; ein zweiter Name ersetzt den ersten, der Zeitpunkt des Meilensteins bleibt. */
export function mark(db: DatabaseSync, { projectId, id, revision, name, at, as }: Op<'mark'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    if (as && as.recipient.kind !== 'user') return userOnly
    if (!db.prepare('SELECT 1 FROM revisions WHERE contextId=? AND revision=?').get(id, revision))
      return refuse('not-found')
    nextGeneration(db)
    db.prepare(
      'INSERT INTO milestones VALUES(?,?,?,?) ON CONFLICT(contextId,revision) DO UPDATE SET name=excluded.name'
    ).run(id, revision, name, at)
    return milestonesOf(db, id)
  })
}

export function compare(db: DatabaseSync, { projectId, id, from, to, as }: Op<'compare'>) {
  if (!exists(db, projectId, id)) return refuse('not-found')
  const denied = guardContext(db, id, as, 'compare')
  if (denied) return denied
  const older = revisionOf(db, projectId, id, from)
  const newer = revisionOf(db, projectId, id, to)
  if ('reason' in older) return older
  if ('reason' in newer) return newer
  return { from: visibleContent(db, id, as, older), to: visibleContent(db, id, as, newer) }
}

const entryRow = v.object({ id: v.string(), section: v.string() })
/** Die gewählten Einträge des Stands mit ihrem Text in beiden Fassungen, in der Folge ihres Anlegens. */
function candidatesOf(db: DatabaseSync, { id, from, base, selection }: Op<'restore'>): RestoreCandidate[] {
  const textAt = (entryId: string, revision: number) => entryAt(db, id, entryId, revision)?.text ?? null
  return db
    .prepare('SELECT entryId AS id,section FROM entries WHERE contextId=? ORDER BY rowid')
    .all(id)
    .flatMap((row) => {
      const entry = rowOf(entryRow, row)
      if (!entry || !selects(selection, entry)) return []
      return [{ ...entry, target: textAt(entry.id, from), base: textAt(entry.id, base) }]
    })
}

const titleRow = v.object({ title: v.string() })
/** Der Name gehört zum ganzen Inhalt und keinem Abschnitt: nur bei voller Wiederherstellung durch den Nutzer. */
function titleOf(db: DatabaseSync, request: Op<'restore'>) {
  const { id, from, base, selection, as } = request
  if (!isWhole(selection) || (as && as.recipient.kind !== 'user')) return {}
  const titleAt = (revision: number) =>
    rowOf(titleRow, db.prepare('SELECT title FROM revisions WHERE contextId=? AND revision=?').get(id, revision))?.title
  const target = titleAt(from)
  return target !== undefined && target !== titleAt(base) ? { title: target, titleBase: base } : {}
}

const revisionRow = v.object({ revision: v.number() })
export function restore(db: DatabaseSync, request: Op<'restore'>) {
  const { projectId, id, base, from, as } = request
  const now = rowOf(
    revisionRow,
    db.prepare('SELECT revision FROM contexts WHERE projectId=? AND contextId=?').get(projectId, id)
  )
  if (!now) return refuse('not-found')
  if (base > now.revision || from > base) return refuse('invalid')
  const denied = guardContext(db, id, as, 'history')
  if (denied) return denied
  // Nur Einträge aus Abschnitten, die der Empfänger heute lesen darf; die übrigen bleiben, wie sie sind.
  const { entries } = visibleContent(db, id, as, { entries: candidatesOf(db, request) })
  const { changes, revive } = restoreChanges(entries, base)
  const title = titleOf(db, request)
  if (!changes.length && !('title' in title)) {
    const content = read(db, projectId, id)
    return 'reason' in content ? content : visibleContent(db, id, as, content)
  }
  const { operationId, provenance, at } = request
  const change = { operationId, base, changes, provenance, ...title }
  return update(db, { op: 'update', projectId, id, at, ...change, ...(as ? { as } : {}) }, revive)
}
