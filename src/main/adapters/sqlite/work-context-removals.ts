/**
 * Löschungen und Widerrufe überdauern eine Rücksicherung des Bestands (Prüfung P1-6, S-61; ADR 0028).
 * Neben `work-contexts.sqlite` liegt eine Merkdatei mit Bestandskennung, Generation und den Kennungen
 * gelöschter Stände und widerrufener Freigaben, nie mit Namen oder Inhalt. Sie wird nach jedem Löschen
 * und Widerrufen neu geschrieben. Beim Öffnen gilt: Ist der Bestand derselbe, aber älter als die
 * Merkdatei, oder lebt ein gemerkter Stand oder eine gemerkte Freigabe wieder, wurde eine ältere Kopie
 * zurückgespielt. Dann löscht Minimap die Stände erneut und widerruft die Freigaben erneut, in einer
 * Transaktion je Stand; nichts kehrt still zurück. Fehlt die Merkdatei, ist sie unlesbar oder gehört sie
 * zu einem anderen Bestand, beginnt sie neu. Eine Rücksicherung des ganzen Ordners samt Merkdatei
 * erkennt Minimap nicht.
 */
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { WorkContextRequest } from '../../ports/work-context-store'
import { idSchema } from '../../../shared/work-contexts/model'
import { transaction } from './work-context-schema'
import { rowOf } from './work-context-rows'
import { deleteAgain } from './work-context-deletion'

const LIST_LIMIT = 100_000
const markerSchema = v.object({
  storeId: v.string(),
  generation: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  contexts: v.pipe(v.array(idSchema), v.maxLength(LIST_LIMIT)),
  grants: v.pipe(v.array(v.pipe(v.string(), v.maxLength(64))), v.maxLength(LIST_LIMIT))
})
type Marker = v.InferOutput<typeof markerSchema>

/** Vorgänge, nach denen die Merkdatei neu geschrieben wird: Löschen und jeder Widerruf. */
const RECORDED: ReadonlySet<WorkContextRequest['op']> = new Set([
  'delete-context',
  'revoke',
  'revoke-source',
  'unlink-source'
])
export const recordsRemovals = (op: WorkContextRequest['op']) => RECORDED.has(op)

/** Die Merkdatei neben dem Bestand; ein Bestand im Arbeitsspeicher hat keine. */
export const removalsPath = (path: string): string | undefined =>
  path === ':memory:' ? undefined : `${path}.removals.json`

function readMarker(file: string): Marker | undefined {
  try {
    const read = v.safeParse(markerSchema, JSON.parse(readFileSync(file, 'utf8')))
    return read.success ? read.output : undefined
  } catch {
    return undefined
  }
}

const storeRow = v.object({ storeId: v.string(), generation: v.number() })
const storeOf = (db: DatabaseSync) => rowOf(storeRow, db.prepare('SELECT storeId,generation FROM store').get())
const idRow = v.object({ id: v.string() })
const idsOf = (db: DatabaseSync, sql: string) =>
  db
    .prepare(sql)
    .all()
    .flatMap((row) => rowOf(idRow, row)?.id ?? [])

/**
 * Schreibt die Merkdatei: die Löschungen und Widerrufe des Bestands, vereint mit den schon gemerkten
 * desselben Bestands. Ersetzt sie in einem Schritt; scheitert das Schreiben, bleibt die alte.
 */
export function recordRemovals(db: DatabaseSync, file: string): void {
  const store = storeOf(db)
  if (!store) return
  const before = readMarker(file)
  const same = before?.storeId === store.storeId ? before : undefined
  const contexts = new Set([...(same?.contexts ?? []), ...idsOf(db, 'SELECT contextId AS id FROM deletions')])
  const grants = new Set([
    ...(same?.grants ?? []),
    ...idsOf(db, 'SELECT grantId AS id FROM grants WHERE revoked IS NOT NULL')
  ])
  const marker: Marker = { ...store, contexts: [...contexts], grants: [...grants] }
  try {
    writeFileSync(`${file}.tmp`, JSON.stringify(marker))
    renameSync(`${file}.tmp`, file)
  } catch {
    // Die Löschung selbst ist schon dauerhaft; die Merkdatei holt das nächste Löschen nach.
  }
}

/** Was eine zurückgespielte Kopie wiederbelebte: gemerkte Stände und Freigaben, die wieder leben. */
function revivedIn(db: DatabaseSync, marker: Marker) {
  const alive = db.prepare('SELECT 1 FROM contexts WHERE contextId=?')
  const live = db.prepare('SELECT 1 FROM grants WHERE grantId=? AND revoked IS NULL')
  return {
    contexts: marker.contexts.filter((id) => alive.get(id)),
    grants: marker.grants.filter((id) => live.get(id))
  }
}

/** Wie viele Stände und Freigaben Minimap nach einer Rücksicherung erneut gelöscht und widerrufen hat. */
export type Restored = { contexts: number; grants: number }

/** Gleicht beim Öffnen mit der Merkdatei ab; wendet Löschungen und Widerrufe nach einer Rücksicherung erneut an. */
export function reapplyRemovals(db: DatabaseSync, file: string, at: number): Restored {
  const marker = readMarker(file)
  const store = storeOf(db)
  const none = { contexts: 0, grants: 0 }
  if (!marker || !store || marker.storeId !== store.storeId) {
    recordRemovals(db, file)
    return none
  }
  const revived = revivedIn(db, marker)
  // Nichts zurückgespielt: Die Merkdatei holt nach, was ein gescheitertes Schreiben verpasste.
  if (store.generation >= marker.generation && !revived.contexts.length && !revived.grants.length) {
    recordRemovals(db, file)
    return none
  }
  for (const id of revived.contexts) deleteAgain(db, id, at)
  transaction(db, () => {
    const revoke = db.prepare('UPDATE grants SET revoked=? WHERE grantId=? AND revoked IS NULL')
    for (const id of revived.grants) revoke.run(at, id)
    // Die Generation steigt über die gemerkte: Spätere Vorgänge zählen nach der Rücksicherung weiter.
    db.prepare('UPDATE store SET generation=max(generation,?)+1').run(marker.generation)
  })
  recordRemovals(db, file)
  return { contexts: revived.contexts.length, grants: revived.grants.length }
}
