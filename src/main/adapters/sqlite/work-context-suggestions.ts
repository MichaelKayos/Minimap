/**
 * Beiträge der Agenten im Bestand der Arbeitsstände (M15, Ticket 61; ADR 0029). Alles in einer
 * Transaktion mit der Prüfung: Ein Beitrag geht je Änderung nach den heutigen Rechten direkt über
 * den gewöhnlichen Änderungsweg (`updateWithin`, mit Herkunft des Agenten) oder wird ein offener
 * Vorschlag; eine abgelehnte Änderung lehnt den ganzen Beitrag ab. Vorschläge liegen außerhalb der
 * Revisionen: Hinterlegen und Ablehnen ändern weder Inhalt noch Versionsnummer.
 *
 * Die Annahme prüft erneut: den Zustand (pausiert und abgeschlossen sperren), die heutigen Rechte des
 * vorschlagenden Agenten (Widerruf, geänderte Rolle) und die Basis (hat sich der Eintrag seither
 * geändert, `stale`). Dann schreibt sie über denselben Änderungsweg, unverändert mit der Herkunft des
 * Agenten, kombiniert als Nutzer.
 */
import { createHash, randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { AccessScope } from '../../ports/work-context-access'
import type { WorkContextRequest } from '../../ports/work-context-store'
import { allowed, type AgentRecipient, type Denied } from '../../../shared/work-contexts/access'
import {
  changeBase,
  entryChangeSchema,
  highestBase,
  type EntryChange,
  type Provenance
} from '../../../shared/work-contexts/entries'
import type { Refused } from '../../../shared/file-problem'
import { lifecycleBlocks } from '../../../shared/work-contexts/lifecycle'
import type { WorkContextReason } from '../../../shared/work-contexts/model'
import { contributionRoute, entryOf, type Suggestion } from '../../../shared/work-contexts/suggestions'
import { transaction } from './work-context-schema'
import { CorruptRow, entryAt, nextGeneration, read, refuse, rowOf } from './work-context-rows'
import { decide, exists, guardContext, sectionsOf } from './work-context-access'
import { stateOf } from './work-context-lifecycle'
import { updateWithin } from './work-context-writes'

type Op<K> = Extract<WorkContextRequest, { op: K }>

const deny = (cause: Denied['cause']): Denied => ({ reason: 'denied', cause })
const revisionRow = v.object({ revision: v.number() })
const currentRevision = (db: DatabaseSync, projectId: string, id: string) =>
  rowOf(revisionRow, db.prepare('SELECT revision FROM contexts WHERE projectId=? AND contextId=?').get(projectId, id))
    ?.revision

/** Die Änderung mit ihrer eigenen Basis; ein neuer Eintrag hat keine. */
const anchored = (change: EntryChange, base: number): EntryChange =>
  change.kind === 'add' ? change : { ...change, base: changeBase(change) ?? base }
const baseOf = (change: EntryChange, base: number) => changeBase(change) ?? base

function digestOf({ id, base, changes, propose, as }: Op<'contribute'>) {
  const content = { id, base, changes, propose: propose ?? false, recipient: as.recipient }
  return createHash('sha256').update(JSON.stringify(content)).digest('hex')
}

const suggestionRow = v.object({
  suggestionId: v.string(),
  entryId: v.string(),
  section: v.string(),
  change: v.string(),
  base: v.number(),
  session: v.string(),
  instance: v.string(),
  agent: v.string(),
  account: v.string(),
  created: v.number(),
  state: v.picklist(['open', 'accepted', 'rejected']),
  decidedBy: v.nullable(v.string())
})
type SuggestionRow = v.InferOutput<typeof suggestionRow>
const columns = 'suggestionId,entryId,section,change,base,session,instance,agent,account,created,state,decidedBy'

function changeOf(row: SuggestionRow): EntryChange {
  try {
    return v.parse(entryChangeSchema, JSON.parse(row.change))
  } catch {
    throw new CorruptRow()
  }
}
const shownSuggestion = (row: SuggestionRow): Suggestion => ({
  id: row.suggestionId,
  entryId: row.entryId,
  section: row.section,
  change: changeOf(row),
  base: row.base,
  author: row.agent,
  sourceSession: row.session,
  created: row.created
})
const rowsWhere = (db: DatabaseSync, where: string, ...args: string[]) =>
  db
    .prepare(`SELECT ${columns} FROM suggestions WHERE ${where} ORDER BY created,rowid`)
    .all(...args)
    .flatMap((row) => rowOf(suggestionRow, row) ?? [])

type Routed = { direct: EntryChange[]; proposed: { change: EntryChange; section: string }[] }

/** Je Änderung der Weg nach den heutigen Rechten ihres gespeicherten Abschnitts. */
function route(db: DatabaseSync, request: Op<'contribute'>): Routed | Denied {
  const sectionOf = sectionsOf(db, request.id)
  const routed: Routed = { direct: [], proposed: [] }
  for (const change of request.changes) {
    const section = sectionOf.get(entryOf(change)) ?? (change.kind === 'add' ? change.entry.section : undefined)
    // Ein unbekannter Eintrag hat keinen Abschnitt und damit keine Rechte: privat.
    if (section === undefined) return deny('private')
    const write = decide(db, request.id, request.as, 'write', section)
    const suggest = decide(db, request.id, request.as, 'suggest', section)
    const way = contributionRoute(write, suggest, request.propose)
    if (way === 'apply') routed.direct.push(change)
    else if (way === 'propose') routed.proposed.push({ change: anchored(change, request.base), section })
    else return way
  }
  return routed
}

/** Ein Vorschlag braucht einen Eintrag zu seiner Basis; ein neuer darf noch nicht bestehen. */
function proposable(db: DatabaseSync, id: string, change: EntryChange, base: number, now: number) {
  if (change.kind === 'add') return !entryAt(db, id, change.entry.id, now)
  return (entryAt(db, id, change.id, baseOf(change, base))?.text ?? null) !== null
}

const contributionRow = v.object({
  digest: v.string(),
  contextId: v.string(),
  revision: v.number(),
  applied: v.number()
})
/** Eine Wiederholung liefert das vorhandene Ergebnis; derselbe Vorgang mit anderem Inhalt nie. */
function replayOf(db: DatabaseSync, request: Op<'contribute'>) {
  const found = rowOf(
    contributionRow,
    db
      .prepare('SELECT digest,contextId,revision,applied FROM contributions WHERE operationId=?')
      .get(request.operationId)
  )
  if (!found) return undefined
  if (found.digest !== digestOf(request) || found.contextId !== request.id) return refuse('operation-reused')
  const suggestions = rowsWhere(db, 'contextId=? AND operationId=?', request.id, request.operationId)
  return { revision: found.revision, applied: found.applied, suggestions: suggestions.map(shownSuggestion) }
}

function insert(
  db: DatabaseSync,
  request: Op<'contribute'>,
  recipient: AgentRecipient,
  { change, section }: Routed['proposed'][number]
): string {
  const suggestionId = randomUUID()
  db.prepare(
    `INSERT INTO suggestions(${columns},contextId,operationId) VALUES(?,?,?,?,?,?,?,?,?,?,'open',NULL,?,?)`
  ).run(
    suggestionId,
    entryOf(change),
    section,
    JSON.stringify(change),
    baseOf(change, request.base),
    recipient.session,
    recipient.instance,
    recipient.agent,
    recipient.account,
    request.as.at,
    request.id,
    request.operationId
  )
  return suggestionId
}

/** Zustand, eindeutige Einträge und Basis, dann der Weg je Änderung; jede Ablehnung vor dem ersten Schreiben. */
function planned(
  db: DatabaseSync,
  request: Op<'contribute'>,
  now: number
): Routed | Denied | Refused<WorkContextReason> {
  const blocked = lifecycleBlocks(stateOf(db, request.id), 'other')
  if (blocked) return deny(blocked)
  const ids = request.changes.map(entryOf)
  if (new Set(ids).size !== ids.length || highestBase(request.base, undefined, request.changes) > now)
    return refuse('invalid')
  const routed = route(db, request)
  if ('reason' in routed) return routed
  const valid = routed.proposed.every(({ change }) => proposable(db, request.id, change, request.base, now))
  return valid ? routed : refuse('invalid')
}

/** Die direkten Änderungen über den gewöhnlichen Änderungsweg, mit Herkunft des Agenten; die neue Revision. */
function applyDirect(db: DatabaseSync, request: Op<'contribute'>, recipient: AgentRecipient, direct: EntryChange[]) {
  const { projectId, id, as, operationId, base } = request
  const provenance = { origin: 'agent' as const, author: recipient.agent, sourceSession: recipient.session }
  const result = updateWithin(db, {
    op: 'update',
    projectId,
    id,
    at: as.at,
    as,
    operationId,
    base,
    changes: direct,
    provenance
  })
  return 'reason' in result ? result : { revision: rowOf(revisionRow, result)?.revision ?? base }
}

/** Ein Beitrag eines bestätigten Agenten; der Nutzer schreibt über `update`. */
export function contribute(db: DatabaseSync, request: Op<'contribute'>) {
  return transaction(db, () => {
    const { projectId, id, as } = request
    const now = currentRevision(db, projectId, id)
    if (now === undefined) return refuse('not-found')
    // Zuerst die Rechte, auch vor einer Wiederholung: Nach einem Widerruf liefert sie nichts mehr.
    const denied = guardContext(db, id, as, 'read')
    if (denied) return denied
    // Der Nutzer schreibt über `update`; eine ungeklärte Identität hat die Prüfung schon abgewiesen.
    const recipient = as.recipient
    if (recipient.kind !== 'agent') return refuse('invalid')
    const replay = replayOf(db, request)
    if (replay) return replay
    const routed = planned(db, request, now)
    if ('reason' in routed) return routed
    const written = routed.direct.length ? applyDirect(db, request, recipient, routed.direct) : undefined
    if (written && 'reason' in written) return written
    if (!written) nextGeneration(db)
    const revision = written?.revision ?? now
    const created = new Set<string>(routed.proposed.map((item) => insert(db, request, recipient, item)))
    const applied = routed.direct.length
    db.prepare('INSERT INTO contributions VALUES(?,?,?,?,?)').run(
      request.operationId,
      digestOf(request),
      id,
      revision,
      applied
    )
    const suggestions = rowsWhere(db, 'contextId=? AND operationId=?', id, request.operationId)
    return {
      revision,
      applied,
      suggestions: suggestions.filter((row) => created.has(row.suggestionId)).map(shownSuggestion)
    }
  })
}

const originRow = v.object({
  entry: v.string(),
  origin: v.picklist(['agent', 'system']),
  author: v.nullable(v.string()),
  revision: v.number()
})
/** Je heutigem Eintrag, wer seine Fassung schrieb, wenn nicht der Nutzer. */
function originsOf(db: DatabaseSync, id: string) {
  return db
    .prepare(
      'SELECT e.entryId AS entry,r.origin,r.author,x.revision FROM entries e JOIN entry_versions x ON x.contextId=e.contextId ' +
        'AND x.entryId=e.entryId AND x.revision=(SELECT max(w.revision) FROM entry_versions w WHERE w.contextId=e.contextId ' +
        'AND w.entryId=e.entryId) JOIN revisions r ON r.contextId=e.contextId AND r.revision=x.revision ' +
        "WHERE e.contextId=? AND x.text IS NOT NULL AND r.origin<>'user' ORDER BY e.rowid"
    )
    .all(id)
    .flatMap((row) => {
      const read = rowOf(originRow, row)
      if (!read) return []
      const { author, ...rest } = read
      return [author === null ? rest : { ...rest, author }]
    })
}

export function contributions(db: DatabaseSync, { projectId, id }: Op<'contributions'>) {
  if (!exists(db, projectId, id)) return refuse('not-found')
  return {
    suggestions: rowsWhere(db, "contextId=? AND state='open'", id).map(shownSuggestion),
    origins: originsOf(db, id)
  }
}

/** Der Vorschlag dieses Stands, oder `not-found`. */
function suggestionOf(db: DatabaseSync, projectId: string, id: string, suggestionId: string) {
  if (!exists(db, projectId, id)) return undefined
  return rowsWhere(db, 'contextId=? AND suggestionId=?', id, suggestionId)[0]
}

/** Seit der Basis unverändert: ein neuer Eintrag fehlt noch, ein vorhandener hat keine jüngere Fassung. */
function unchanged(db: DatabaseSync, id: string, row: SuggestionRow, change: EntryChange, now: number) {
  const current = entryAt(db, id, entryOf(change), now)
  if (change.kind === 'add') return !current
  return !!current && current.text !== null && current.revision <= row.base
}

/** Die Änderung der Annahme: unverändert ohne eigene Basis, kombiniert mit dem Text des Nutzers. */
function acceptedChange(change: EntryChange, combined?: { text: string }): EntryChange | undefined {
  if (!combined) return change.kind === 'add' ? change : { ...change, base: undefined }
  if (change.kind === 'add') return { kind: 'add', entry: { ...change.entry, text: combined.text } }
  return change.kind === 'edit' ? { kind: 'edit', id: change.id, text: combined.text } : undefined
}

/** Zustand und heutige Rechte des vorschlagenden Agenten: Widerruf und geänderte Rolle gehen vor. */
function recheck(db: DatabaseSync, id: string, row: SuggestionRow, at: number): Denied | undefined {
  const blocked = lifecycleBlocks(stateOf(db, id), 'other')
  if (blocked) return deny(blocked)
  const { session, instance, agent, account } = row
  const proposer: AccessScope = { recipient: { kind: 'agent', session, instance, agent, account }, at }
  const decision = decide(db, id, proposer, 'suggest', row.section)
  return allowed(decision) ? undefined : decision
}

/**
 * Was die Annahme schreibt: unverändert auf der heutigen Revision mit der Herkunft des Agenten, wenn
 * sich der Eintrag seit der Basis nicht änderte; kombiniert auf der Revision, die der Nutzer sah.
 */
function acceptance(db: DatabaseSync, request: Op<'accept'>, row: SuggestionRow, now: number) {
  const { combined } = request
  const proposed = changeOf(row)
  if (!combined && !unchanged(db, request.id, row, proposed, now)) return refuse('stale')
  const change = acceptedChange(proposed, combined)
  if (!change || (combined && combined.base > now)) return refuse('invalid')
  const provenance: Provenance = combined
    ? { origin: 'user' }
    : { origin: 'agent', author: row.agent, sourceSession: row.session }
  return { change, provenance, base: combined?.base ?? now }
}

export function accept(db: DatabaseSync, request: Op<'accept'>) {
  return transaction(db, () => {
    const { projectId, id, operationId, at } = request
    const row = suggestionOf(db, projectId, id, request.suggestionId)
    if (!row) return refuse('not-found')
    // Eine Wiederholung nach verlorener Antwort liefert den heutigen Inhalt, ohne neue Revision.
    if (row.state === 'accepted' && row.decidedBy === operationId) return read(db, projectId, id)
    if (row.state !== 'open') return refuse('stale')
    const denied = recheck(db, id, row, at)
    if (denied) return denied
    const planned = acceptance(db, request, row, currentRevision(db, projectId, id) ?? 0)
    if ('reason' in planned) return planned
    const { change, provenance, base } = planned
    const as: AccessScope = { recipient: { kind: 'user' }, at }
    const changes = [change]
    const result = updateWithin(db, { op: 'update', projectId, id, operationId, base, changes, provenance, at, as })
    if ('reason' in result) return result
    db.prepare("UPDATE suggestions SET state='accepted',decided=?,decidedBy=? WHERE suggestionId=?").run(
      at,
      operationId,
      row.suggestionId
    )
    return result
  })
}

export function reject(db: DatabaseSync, { projectId, id, suggestionId, at }: Op<'reject'>) {
  return transaction(db, () => {
    const row = suggestionOf(db, projectId, id, suggestionId)
    if (!row) return refuse('not-found')
    if (row.state === 'rejected') return true
    if (row.state !== 'open') return refuse('stale')
    const blocked = lifecycleBlocks(stateOf(db, id), 'user')
    if (blocked) return deny(blocked)
    nextGeneration(db)
    db.prepare("UPDATE suggestions SET state='rejected',decided=? WHERE suggestionId=?").run(at, suggestionId)
    return true
  })
}

export function reopenSuggestion(db: DatabaseSync, { projectId, id, suggestionId }: Op<'reopen-suggestion'>) {
  return transaction(db, () => {
    const row = suggestionOf(db, projectId, id, suggestionId)
    if (!row) return refuse('not-found')
    if (row.state === 'open') return true
    if (row.state !== 'rejected') return refuse('stale')
    const blocked = lifecycleBlocks(stateOf(db, id), 'user')
    if (blocked) return deny(blocked)
    nextGeneration(db)
    db.prepare("UPDATE suggestions SET state='open',decided=NULL WHERE suggestionId=?").run(suggestionId)
    return true
  })
}
