/**
 * Zuordnung von Ständen und Arbeitskopien im Bestand (Ticket 75). Ein Paar aus Stand und Kopie-ID
 * mit dem Ort, an dem es zuletzt galt. Keine Revision, kein Zustandswechsel, keine Freigabe. Eine
 * entfernte Arbeitskopie oder eine aufgehobene Bindung lässt das Paar bestehen; es zeigt dann den
 * zuletzt bekannten Ort. Ein umgezogener Ordner, den 57 ausdrücklich wiederverknüpfte, behält seine
 * Kopie-ID und nimmt die Zuordnung mit.
 */
import type { DatabaseSync } from 'node:sqlite'
import type { WorkContextRequest } from '../../ports/work-context-store'
import { ASSIGNMENT_LIMITS, storedAssignmentSchema } from '../../../shared/work-contexts/assignments'
import { transaction } from './work-context-schema'
import { nextGeneration, refuse, rowOf } from './work-context-rows'
import { exists } from './work-context-access'
import * as v from 'valibot'

type Op<K> = Extract<WorkContextRequest, { op: K }>

const pairs =
  'SELECT a.contextId,a.checkoutId,coalesce(k.path,a.path) AS path,coalesce(k.folder,a.folder) AS folder,' +
  'r.title,c.state,a.created FROM assignments a JOIN contexts c ON c.contextId=a.contextId ' +
  'JOIN revisions r ON r.contextId=c.contextId AND r.revision=c.revision ' +
  'LEFT JOIN checkouts k ON k.checkoutId=a.checkoutId WHERE c.projectId=? ORDER BY a.created,a.rowid'

export function assignments(db: DatabaseSync, { projectId }: Op<'assignments'>) {
  return db
    .prepare(pairs)
    .all(projectId)
    .map((row) => rowOf(storedAssignmentSchema, row))
}

const countRow = v.object({ count: v.number() })
export function assign(db: DatabaseSync, { projectId, id, checkout, at }: Op<'assign'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    // Nur eine Arbeitskopie desselben Projekts; ihre Bindung legte der Dienst vorher an.
    if (!db.prepare('SELECT 1 FROM checkouts WHERE checkoutId=? AND projectId=?').get(checkout.checkoutId, projectId))
      return refuse('invalid')
    if (db.prepare('SELECT 1 FROM assignments WHERE contextId=? AND checkoutId=?').get(id, checkout.checkoutId))
      return true
    const count = rowOf(countRow, db.prepare('SELECT count(*) AS count FROM assignments WHERE contextId=?').get(id))
    if ((count?.count ?? 0) >= ASSIGNMENT_LIMITS.perContext) return refuse('invalid')
    nextGeneration(db)
    db.prepare('INSERT INTO assignments VALUES(?,?,?,?,?)').run(
      id,
      checkout.checkoutId,
      checkout.path,
      checkout.folder,
      at
    )
    return true
  })
}

export function unassign(db: DatabaseSync, { projectId, id, checkoutId }: Op<'unassign'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    nextGeneration(db)
    db.prepare('DELETE FROM assignments WHERE contextId=? AND checkoutId=?').run(id, checkoutId)
    return true
  })
}
