/**
 * Verweise von Sessions auf endgültig gelöschte Stände (Ticket 72): nur Kennung, Art, Fassung und
 * Ergebnis der letzten Verwendung, nie ein Name. Die Oberfläche zeigt sie als „Quelle gelöscht“.
 */
import type { DatabaseSync } from 'node:sqlite'
import { deletedRefSchema, type DeletedRef } from '../../../shared/work-contexts/deletion'
import { present, rowOf } from './work-context-rows'

/** Die Verweise der Sessions eines Projekts in der Reihenfolge ihrer Löschung. */
export function deletedRefsOf(db: DatabaseSync, owner: string, kinds: readonly DeletedRef['kind'][]): DeletedRef[] {
  return db
    .prepare(
      `SELECT session,contextId,kind,revision,outcome FROM deleted_refs WHERE owner=? AND kind IN (${kinds.map(() => '?').join(',')}) ORDER BY at,rowid`
    )
    .all(owner, ...kinds)
    .flatMap((row) => rowOf(deletedRefSchema, present(row)) ?? [])
}

/**
 * Die Session hat ein neues Ziel gewählt oder ist ohne Kontext weiter: Das gelöschte Schreibziel wird
 * früherer Bezug und erscheint nicht mehr am Eingabefeld.
 */
export function settleDeletedTarget(db: DatabaseSync, session: string) {
  db.prepare("UPDATE OR REPLACE deleted_refs SET kind='base' WHERE session=? AND kind='target'").run(session)
}
