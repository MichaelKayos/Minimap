/**
 * Lesen aus dem Bestand der Arbeitsstände (Tickets 49 und 50): aktueller Inhalt mit Einträgen und
 * offenen Konflikten, Inhalt zu einer Revision, Historie und Entwürfe. Gespeichertes JSON wird mit
 * Valibot gelesen; eine Zeile, die nicht passt, meldet `corrupt`.
 */
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import * as v from 'valibot'
import { entryChangeSchema, proposalSchema } from '../../../shared/work-contexts/entries'
import {
  idSchema,
  workContextSummarySchema,
  type WorkContextReason,
  type WorkContextSummary
} from '../../../shared/work-contexts/model'
import type { EntryState } from '../../../shared/work-contexts/merge'
import { lifecycleStateSchema, sourceDefault } from '../../../shared/work-contexts/lifecycle'

export const refuse = (reason: WorkContextReason) => ({ reason })

/** Eine gespeicherte Zeile passt nicht zum Schema. */
export class CorruptRow extends Error {}
export function rowOf<T>(schema: v.GenericSchema<unknown, T>, row: unknown): T | undefined {
  if (row === undefined) return undefined
  const read = v.safeParse(schema, row)
  if (!read.success) throw new CorruptRow()
  return read.output
}
function json<T>(schema: v.GenericSchema<unknown, T>, text: unknown): T {
  try {
    return rowOf(schema, JSON.parse(String(text))) as T
  } catch {
    throw new CorruptRow()
  }
}

/** Die nächste Bestandsgeneration; jede schreibende Transaktion nimmt genau eine. */
export function nextGeneration(db: DatabaseSync) {
  const row = db.prepare('UPDATE store SET generation=generation+1 RETURNING generation').get()
  const generation = rowOf(v.object({ generation: v.number() }), row)?.generation
  if (generation === undefined) throw new CorruptRow()
  return generation
}

/** NULL-Spalten fallen weg, damit optionale Felder fehlen statt `null` zu sein. */
export function present(row: Record<string, SQLInputValue>) {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null))
}

export const current =
  'SELECT c.contextId AS id,c.projectId,r.title,c.revision,c.created,r.created AS updated,c.state,c.previous,c.purpose,' +
  '(SELECT count(*) FROM links l WHERE l.contextId=c.contextId) AS links ' +
  'FROM contexts c JOIN revisions r ON r.contextId=c.contextId AND r.revision=c.revision WHERE c.projectId=?'

/** Eine Zeile aus `current` mit der Vorbelegung neuer Quellen aus ihrem Zustand (Ticket 57, D33). */
export function summaryOf(row: Record<string, SQLInputValue>) {
  const state = rowOf(v.object({ state: lifecycleStateSchema }), row)?.state ?? 'active'
  return { ...present(row), sourceDefault: sourceDefault(state) }
}

const fields = workContextSummarySchema.entries
/**
 * Eine Zeile aus `current`, die nicht zum Schema passt (S-03): nur Kennung und Projekt, dazu was
 * davon lesbar blieb, sonst Vorgaben; `undefined`, wenn selbst die Kennung fehlt.
 */
export function damagedSummary(row: Record<string, SQLInputValue>): WorkContextSummary | undefined {
  const keys = v.safeParse(v.object({ id: idSchema, projectId: idSchema }), row)
  if (!keys.success) return undefined
  const or = <T>(schema: v.GenericSchema<unknown, T>, value: unknown, fallback: T): T => {
    const read = v.safeParse(schema, value)
    return read.success ? read.output : fallback
  }
  const created = or(fields.created, row['created'], 0)
  return {
    ...keys.output,
    title: or(fields.title, row['title'], ''),
    revision: or(fields.revision, row['revision'], 1),
    created,
    updated: or(fields.updated, row['updated'], created),
    damaged: true
  }
}

const latest =
  'SELECT max(w.revision) FROM entry_versions w WHERE w.contextId=e.contextId AND w.entryId=e.entryId AND w.revision<=?'
/** Die Einträge zu einer Revision, in der Reihenfolge ihres Anlegens. */
function entriesAt(db: DatabaseSync, id: string, revision: number) {
  return db
    .prepare(
      'SELECT e.entryId AS id,e.section,x.text FROM entries e JOIN entry_versions x ON x.contextId=e.contextId ' +
        `AND x.entryId=e.entryId AND x.revision=(${latest}) WHERE e.contextId=? AND x.text IS NOT NULL ORDER BY e.rowid`
    )
    .all(revision, id)
}

const stateRow = v.object({ section: v.string(), text: v.nullable(v.string()), revision: v.number() })
/** Ein Eintrag zu einer Revision; fehlt er, gab es ihn da noch nicht. */
export function entryAt(db: DatabaseSync, id: string, entryId: string, revision: number): EntryState | undefined {
  const row = db
    .prepare(
      'SELECT e.section,x.text,x.revision FROM entries e JOIN entry_versions x ON x.contextId=e.contextId ' +
        `AND x.entryId=e.entryId AND x.revision=(${latest}) WHERE e.contextId=? AND e.entryId=?`
    )
    .get(revision, id, entryId)
  return rowOf(stateRow, row)
}

/** Die erste Revision, seit der der Titel `title` lautet. */
export const titleSince = (db: DatabaseSync, id: string, title: string) =>
  rowOf(
    v.object({ since: v.number() }),
    db
      .prepare('SELECT coalesce(max(revision),0)+1 AS since FROM revisions WHERE contextId=? AND title<>?')
      .get(id, title)
  )?.since ?? 1

/** Die Revision der Fassung, die heute im Inhalt steht: beim Titel seit wann er gilt (55). */
const keptNow =
  'CASE WHEN k.entryId IS NULL THEN (SELECT coalesce(max(t.revision),0)+1 FROM revisions t WHERE t.contextId=k.contextId ' +
  'AND t.title<>(SELECT n.title FROM revisions n JOIN contexts c ON c.contextId=n.contextId AND c.revision=n.revision ' +
  'WHERE n.contextId=k.contextId)) ELSE (SELECT max(w.revision) FROM entry_versions w WHERE w.contextId=k.contextId ' +
  'AND w.entryId=k.entryId) END AS current'
const provenance = 'r.origin,r.author,r.sourceSession,r.created'
function openConflicts(db: DatabaseSync, id: string) {
  return db
    .prepare(
      `SELECT k.conflictId AS id,k.entryId,k.base,k.revision,k.kept,${keptNow},k.proposal,${provenance} FROM conflicts k ` +
        'JOIN revisions r ON r.contextId=k.contextId AND r.revision=k.revision WHERE k.contextId=? AND k.resolved IS NULL ' +
        'ORDER BY k.revision,k.rowid'
    )
    .all(id)
    .map(({ proposal, ...row }) => ({
      ...present(row),
      entryId: row['entryId'],
      proposal: json(proposalSchema, proposal)
    }))
}

/** Der aktuelle Inhalt mit offenen Konflikten, oder `not-found`. */
export function read(db: DatabaseSync, projectId: string, id: string) {
  const found = db.prepare(current + ' AND c.contextId=?').get(projectId, id)
  if (!found) return refuse('not-found')
  const revision = rowOf(v.object({ revision: v.number() }), found)?.revision ?? 0
  return { ...summaryOf(found), entries: entriesAt(db, id, revision), conflicts: openConflicts(db, id) }
}

const history =
  `SELECT r.revision,r.generation,${provenance},r.operationId FROM revisions r JOIN contexts c USING(contextId) ` +
  'WHERE c.projectId=? AND r.contextId=?'
export function historyOf(db: DatabaseSync, projectId: string, id: string) {
  if (!db.prepare('SELECT 1 FROM contexts WHERE projectId=? AND contextId=?').get(projectId, id))
    return refuse('not-found')
  return db
    .prepare(history + ' ORDER BY r.revision')
    .all(projectId, id)
    .map(present)
}

export function revisionOf(db: DatabaseSync, projectId: string, id: string, revision: number) {
  const found = db
    .prepare(history.replace('SELECT ', 'SELECT r.title,') + ' AND r.revision=?')
    .get(projectId, id, revision)
  if (!found) return refuse('not-found')
  return { id, ...present(found), entries: entriesAt(db, id, revision) }
}

const draftRow = v.object({ changes: v.string() })
export function draftsOf(db: DatabaseSync, id: string) {
  return db
    .prepare(
      'SELECT draftId AS id,base,operationId,title,titleBase,changes,saved FROM drafts WHERE contextId=? ORDER BY saved,rowid'
    )
    .all(id)
    .map((row) => ({ ...present(row), changes: json(v.array(entryChangeSchema), rowOf(draftRow, row)?.changes) }))
}
