/**
 * Endgültiges Löschen im Bestand (Ticket 72; D38, D39, ADR 0028). Eine Transaktion entfernt jede
 * Zeile mit Bezug auf den Stand nach `DELETION_PLAN`, bereinigt Ableitungen anderer Stände, die aus
 * ihm schöpften, und hinterlegt nur die inhaltsfreie Kennung mit Generation. `secure_delete` (beim
 * Öffnen gesetzt) überschreibt die freien Seiten, ein Checkpoint leert das WAL: Der Inhalt bleibt nicht in der Datei
 * zurück, soweit SQLite es zusichert. Kopien außerhalb des Bestands (Sicherungen, Exporte) bleiben.
 */
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { DeletionRequest } from '../../ports/work-context-deletion'
import { textDigest } from '../../../shared/work-contexts/base-context'
import { sameScope, type DeletionScope } from '../../../shared/work-contexts/deletion'
import type { Derivation } from '../../../shared/work-contexts/derivations'
import { transaction } from './work-context-schema'
import { nextGeneration, refuse, rowOf } from './work-context-rows'
import { exists } from './work-context-access'
import { derivationOf, SELECT as DERIVATIONS } from './work-context-derivations'

type Op<K> = Extract<DeletionRequest, { op: K }>

/** Was mit den Zeilen einer Tabelle geschieht: löschen oder nur den Verweis lösen (`detach`). */
interface PlanStep {
  table: string
  column: string
  action: 'delete' | 'detach'
}
const remove = (table: string): PlanStep => ({ table, column: 'contextId', action: 'delete' })

/**
 * Jede Tabelle mit Bezug auf einen Stand, Kinder vor ihren Eltern. Ein Test vergleicht die Liste mit
 * dem Schema: Eine neue Tabelle mit Spalte `contextId` oder Fremdschlüssel auf `contexts` muss hier
 * stehen. `run_targets` behält den Lauf ohne Ziel: Spätere Fakten desselben Laufs bleiben ohne
 * Zuordnung, statt in einen anderen Stand zu fallen (62).
 */
export const DELETION_PLAN: readonly PlanStep[] = [
  remove('entry_versions'),
  remove('entries'),
  remove('milestones'),
  remove('conflicts'),
  remove('drafts'),
  remove('operations'),
  remove('section_rights'),
  remove('grants'),
  remove('sections'),
  remove('links'),
  remove('assignments'),
  remove('context_uses'),
  remove('session_links'),
  remove('suggestions'),
  remove('contributions'),
  remove('source_uses'),
  remove('session_sources'),
  remove('continuations'),
  remove('derivations'),
  { table: 'run_targets', column: 'contextId', action: 'detach' },
  remove('context_facts'),
  remove('closing_answers'),
  remove('exchanges'),
  remove('revisions'),
  remove('contexts')
]

/** Die Tabellen des Löschstands: Sie tragen Kennungen gelöschter Stände, nie deren Inhalt. */
export const TOMBSTONE_TABLES: readonly string[] = ['deletions', 'deleted_operations', 'deleted_refs']

const countRow = v.object({ count: v.number() })
const countOf = (db: DatabaseSync, sql: string, ...args: string[]) =>
  rowOf(countRow, db.prepare(`SELECT count(*) AS count FROM ${sql}`).get(...args))?.count ?? 0

/** Ein freigegebener redigierter Text, dessen Freigabe noch zu seinem Inhalt passt (64, D37). */
const released = (doc: Derivation) => doc.kind === 'redacted' && doc.release?.digest === textDigest(doc.text)
const ZERO_DIGEST = '0'.repeat(16)

/**
 * Ableitungen anderer Stände, deren Herkunft den Stand nennt oder unlesbar ist. Entfernt werden alle
 * außer einem ausdrücklich freigegebenen redigierten Text: Den hat der Nutzer als eigenständige
 * Fassung geprüft; er behält die Kennung der Quelle ohne deren Prüfsumme.
 */
function dependentsOf(db: DatabaseSync, id: string) {
  const docs = db
    .prepare(`${DERIVATIONS} WHERE contextId<>? AND instr(coalesce(origin,''),?)>0`)
    .all(id, id)
    .flatMap((row) => derivationOf(row) ?? [])
    .filter((doc) => !doc.origin || doc.origin.sources.some((source) => source.contextId === id))
  return { removed: docs.filter((doc) => !released(doc)), kept: docs.filter(released) }
}

const revisionRow = v.object({ revision: v.number() })
/** Der heutige Umfang; ohne Stand `undefined`. Liest nur. */
function scopeOf(db: DatabaseSync, id: string): DeletionScope | undefined {
  const context = rowOf(revisionRow, db.prepare('SELECT revision FROM contexts WHERE contextId=?').get(id))
  if (!context) return undefined
  const where = 'WHERE contextId=?'
  return {
    revision: context.revision,
    revisions: countOf(db, `revisions ${where}`, id),
    milestones: countOf(db, `milestones ${where}`, id),
    suggestions: countOf(db, `suggestions ${where} AND state='open'`, id),
    conflicts: countOf(db, `conflicts ${where} AND resolved IS NULL`, id),
    drafts: countOf(db, `drafts ${where}`, id),
    links: countOf(db, `links ${where}`, id),
    grants: countOf(db, `grants ${where} AND revoked IS NULL`, id),
    sessions: countOf(
      db,
      `(SELECT session FROM session_links ${where} UNION SELECT session FROM session_sources ${where})`,
      id,
      id
    ),
    derivations: countOf(db, `derivations ${where}`, id),
    dependents: dependentsOf(db, id).removed.length
  }
}

export function deletionScope(db: DatabaseSync, { projectId, id }: Op<'deletion-scope'>) {
  return exists(db, projectId, id) ? (scopeOf(db, id) ?? refuse('not-found')) : refuse('not-found')
}

/** Die letzte Verwendung als Fassung und Ergebnis; eine offene gilt als ungewiss übermittelt. */
const lastUse = (table: string, owner: string) =>
  ['revision', "CASE outcome WHEN 'sent' THEN 'sent' ELSE 'unclear' END"].map(
    (column) =>
      `(SELECT ${column} FROM ${table} u WHERE u.session=s.session AND u.contextId=s.contextId${owner} ` +
      'ORDER BY u.at DESC,u.rowid DESC LIMIT 1)'
  )

/** Je Session nur, dass sie den Stand hatte, mit Fassung und Ergebnis der letzten Verwendung. */
function traceSessions(db: DatabaseSync, projectId: string, id: string, at: number) {
  const [baseRevision, baseOutcome] = lastUse('context_uses', '')
  db.prepare(
    "INSERT OR IGNORE INTO deleted_refs SELECT ?,s.session,s.contextId,CASE s.role WHEN 'target' THEN 'target' ELSE 'base' END," +
      `${baseRevision},${baseOutcome},? FROM session_links s WHERE s.contextId=?`
  ).run(projectId, at, id)
  const [sourceRevision, sourceOutcome] = lastUse('source_uses', ' AND u.owner=s.owner')
  db.prepare(
    `INSERT OR IGNORE INTO deleted_refs SELECT s.owner,s.session,s.contextId,'source',${sourceRevision},${sourceOutcome},? ` +
      'FROM (SELECT owner,session,contextId FROM session_sources WHERE contextId=? ' +
      'UNION SELECT owner,session,contextId FROM source_uses WHERE contextId=?) s'
  ).run(at, id, id)
  // Die Übergabe an einen neuen Chat (70): Fassung ihrer Grundlage, sobald sie vorgemerkt oder gesendet war.
  db.prepare(
    "INSERT OR IGNORE INTO deleted_refs SELECT c.owner,c.session,c.contextId,'continuation'," +
      "CASE WHEN c.outcome IS NULL THEN NULL ELSE (SELECT json_extract(s.value,'$.revision') FROM derivations d," +
      "json_each(CASE WHEN json_valid(d.origin) THEN d.origin END,'$.sources') s WHERE d.derivationId=c.derivationId AND json_extract(s.value,'$.contextId')=c.contextId) END," +
      "CASE c.outcome WHEN 'sent' THEN 'sent' WHEN NULL THEN NULL ELSE 'unclear' END,? FROM continuations c WHERE c.contextId=? AND c.owner=?"
  ).run(at, id, projectId)
  // Ohne Verwendung bleibt keine Fassung; das Ergebnis gilt nur mit ihr.
  db.prepare('UPDATE deleted_refs SET outcome=NULL WHERE contextId=? AND revision IS NULL').run(id)
}

/** Entfernt abhängige Ableitungen und löst in den behaltenen die Prüfsumme der gelöschten Quelle. */
function cleanDependents(db: DatabaseSync, id: string) {
  const { removed, kept } = dependentsOf(db, id)
  const drop = db.prepare('DELETE FROM derivations WHERE derivationId=?')
  for (const doc of removed) drop.run(doc.id)
  const scrub = db.prepare('UPDATE derivations SET origin=? WHERE derivationId=?')
  for (const doc of kept) {
    if (!doc.origin) continue
    const sources = doc.origin.sources.map((source) =>
      source.contextId === id ? { ...source, digest: ZERO_DIGEST } : source
    )
    scrub.run(JSON.stringify({ ...doc.origin, sources }), doc.id)
  }
}

/** Leert das WAL in die Datei und kürzt es; ein Leser kann es aufhalten, dann beim nächsten Mal. */
function checkpoint(db: DatabaseSync) {
  try {
    db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get()
  } catch {
    // Der Checkpoint ist eine Bereinigung; die Löschung selbst ist schon dauerhaft.
  }
}

export function deleteContext(db: DatabaseSync, { projectId, id, scope, at }: Op<'delete-context'>) {
  const result = transaction(db, () => {
    const now = exists(db, projectId, id) ? scopeOf(db, id) : undefined
    if (!now) return refuse('not-found')
    if (!sameScope(scope, now)) return refuse('stale')
    const generation = nextGeneration(db)
    db.prepare('INSERT INTO deletions VALUES(?,?,?,?)').run(id, projectId, generation, at)
    db.prepare('INSERT INTO deleted_operations SELECT operationId,contextId FROM operations WHERE contextId=?').run(id)
    traceSessions(db, projectId, id, at)
    cleanDependents(db, id)
    for (const step of DELETION_PLAN) {
      const sql =
        step.action === 'delete'
          ? `DELETE FROM ${step.table} WHERE ${step.column}=?`
          : `UPDATE ${step.table} SET ${step.column}=NULL WHERE ${step.column}=?`
      db.prepare(sql).run(id)
    }
    return true as const
  })
  if (result === true) checkpoint(db)
  return result
}

const ownerRow = v.object({ projectId: v.string() })
/**
 * Löscht einen Stand erneut, den eine zurückgespielte ältere Kopie wiederbelebte (P1-6, S-61): Die
 * Löschung war schon bestätigt, deshalb gilt der heutige Umfang.
 */
export function deleteAgain(db: DatabaseSync, id: string, at: number) {
  const owner = rowOf(ownerRow, db.prepare('SELECT projectId FROM contexts WHERE contextId=?').get(id))
  const scope = owner && scopeOf(db, id)
  if (owner && scope) deleteContext(db, { op: 'delete-context', projectId: owner.projectId, id, scope, at })
}

const targetRow = v.object({ checkoutId: v.string(), path: v.string() })
/**
 * Je Austausch die Arbeitskopie mit ihrem Pfad: aus der Zuordnung, sonst aus der bekannten Arbeitskopie.
 * Auch ein offener Versuch zählt; ob die Datei liegt, entscheidet erst der Blick ins Dateisystem.
 */
export function exportTargets(db: DatabaseSync, { projectId, id }: Op<'export-targets'>) {
  if (!exists(db, projectId, id)) return refuse('not-found')
  return db
    .prepare(
      'SELECT x.checkoutId,coalesce(a.path,k.path) AS path FROM exchanges x ' +
        'LEFT JOIN assignments a ON a.contextId=x.contextId AND a.checkoutId=x.checkoutId ' +
        'LEFT JOIN checkouts k ON k.checkoutId=x.checkoutId WHERE x.contextId=? AND coalesce(a.path,k.path) IS NOT NULL ORDER BY x.rowid'
    )
    .all(id)
    .flatMap((row) => rowOf(targetRow, row) ?? [])
}
