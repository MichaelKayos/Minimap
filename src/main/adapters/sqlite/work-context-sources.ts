/**
 * Wissensquellen im Bestand der Arbeitsstände (Ticket 63). Die Zeile in `session_sources` ist die
 * einzige Erlaubnis, über das Projekt der Session hinaus zu lesen: Eine Quelle kann einem anderen
 * Projekt gehören, alles Übrige bleibt in seinem Projekt. Quellen werden nie geschrieben; auch ihr
 * Zustand bleibt, wie er ist. Eigene Transaktionen, weil `transaction` nicht verschachtelt.
 */
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { SourceRequest } from '../../ports/work-context-sources'
import type { AgentRecipient } from '../../../shared/work-contexts/access'
import { lifecycleStateSchema } from '../../../shared/work-contexts/lifecycle'
import {
  choiceAtLink,
  loadRevision,
  preparedSchema,
  sourceDigest,
  sourceSections,
  selected,
  sessionSourceSchema,
  sourceUseSchema,
  type Prepared,
  type SessionSource,
  type SourceSection
} from '../../../shared/work-contexts/sources'
import { transaction } from './work-context-schema'
import { nextGeneration, refuse, revisionOf, rowOf } from './work-context-rows'
import { released } from '../../../shared/work-contexts/base-context'
import { accessOf, visibleContent } from './work-context-access'
import { structureOf } from './work-context-structure'
import { deletedRefsOf } from './work-context-deleted-refs'

type Op<K> = Extract<SourceRequest, { op: K }>

const text = v.string()
const number = v.number()
const contextRow = v.object({ projectId: text, title: text, state: lifecycleStateSchema, revision: number })
const contextSql =
  'SELECT c.projectId,r.title,c.state,c.revision FROM contexts c JOIN revisions r ON r.contextId=c.contextId AND r.revision=c.revision WHERE c.contextId=?'
/** Ein Stand gleich welchen Projekts; nur über eine Verknüpfung oder als Wahl für eine. */
export const contextOf = (db: DatabaseSync, id: string) => rowOf(contextRow, db.prepare(contextSql).get(id))

/** Der zuletzt bekannte Pfad eines Projekts, wie bei der Wiederverknüpfung. */
const pathSql =
  'coalesce((SELECT k.path FROM checkouts k WHERE k.projectId=p.projectId ORDER BY k.confirmed DESC,k.rowid DESC LIMIT 1),p.anchorPath)'
export const projectPath = (db: DatabaseSync, projectId: string) =>
  rowOf(
    v.object({ path: text }),
    db.prepare(`SELECT ${pathSql} AS path FROM projects p WHERE p.projectId=?`).get(projectId)
  )?.path ?? ''

const known = (db: DatabaseSync, projectId: string) =>
  !!db.prepare('SELECT 1 FROM projects WHERE projectId=?').get(projectId)

/**
 * Ist der Stand das Schreibziel der Session: Er wird nie zugleich ihre Quelle (D12). Ziel ist er ab
 * dem Anhängen (`session_links`, Ticket 58), nicht erst mit der Freigabe beim ersten Versand.
 */
const target = (db: DatabaseSync, session: string, contextId: string) =>
  !!db
    .prepare(
      "SELECT 1 FROM session_links WHERE session=? AND contextId=? AND role='target' UNION ALL " +
        "SELECT 1 FROM grants WHERE session=? AND contextId=? AND use='target' AND revoked IS NULL"
    )
    .get(session, contextId, session, contextId)

/**
 * Wird ein Stand Schreibziel der Session (58), endet seine Rolle als ihre Quelle: Verknüpfung,
 * bestätigte Auswahl und gültige Lesefreigabe entfallen, sonst fände die Prüfung zuerst die
 * schreibgeschützte Quellfreigabe. Ein Widerruf bleibt stehen (D54), Verwendungen ebenso.
 */
export function dropSource(db: DatabaseSync, session: string, contextId: string) {
  db.prepare("DELETE FROM grants WHERE contextId=? AND session=? AND use='source' AND revoked IS NULL").run(
    contextId,
    session
  )
  db.prepare('DELETE FROM session_sources WHERE session=? AND contextId=?').run(session, contextId)
}

const sourceRow = v.object({
  mode: v.picklist(['dynamic', 'fixed']),
  fixed: v.nullable(number),
  prepared: v.nullable(text)
})
function linkOf(db: DatabaseSync, owner: string, session: string, contextId: string) {
  return rowOf(
    sourceRow,
    db
      .prepare('SELECT mode,fixed,prepared FROM session_sources WHERE owner=? AND session=? AND contextId=?')
      .get(owner, session, contextId)
  )
}

export function preparedOf(value: string | null): Prepared | undefined {
  if (value === null) return undefined
  try {
    return rowOf(preparedSchema, JSON.parse(value))
  } catch {
    return undefined
  }
}

/** Ob für Session und Quelle eine Freigabe gilt, keine bestand oder die letzte widerrufen ist. */
function grantState(db: DatabaseSync, session: string, contextId: string): SessionSource['grant'] {
  const rows = db
    .prepare("SELECT revoked FROM grants WHERE contextId=? AND session=? AND use='source'")
    .all(contextId, session)
  if (rows.some((row) => row['revoked'] === null)) return 'live'
  return rows.length ? 'revoked' : 'none'
}

/** Widerruft alle gültigen Quellfreigaben der Session an diesem Stand. */
function revokeGrants(db: DatabaseSync, session: string, contextId: string, at: number) {
  db.prepare("UPDATE grants SET revoked=? WHERE contextId=? AND session=? AND use='source' AND revoked IS NULL").run(
    at,
    contextId,
    session
  )
}

const listRow = v.object({
  contextId: text,
  mode: v.picklist(['dynamic', 'fixed']),
  fixed: v.nullable(number),
  prepared: v.nullable(text),
  created: number,
  updated: number
})
const usedSections = v.object({ sections: text })
/** Abschnitte, die diese Session übermittelt hat und die heute privat sind; ohne solche nichts. */
function withdrawnOf(db: DatabaseSync, owner: string, session: string, contextId: string) {
  const access = accessOf(db, { op: 'access', projectId: contextOf(db, contextId)?.projectId ?? '', id: contextId })
  if ('reason' in access) return {}
  const sent = db
    .prepare("SELECT sections FROM source_uses WHERE owner=? AND session=? AND contextId=? AND outcome<>'pending'")
    .all(owner, session, contextId)
    .flatMap((row) => {
      const parsed = v.safeParse(v.array(v.string()), JSON.parse(rowOf(usedSections, row)?.sections ?? '[]'))
      return parsed.success ? parsed.output : []
    })
  const withdrawn = [...new Set(sent)].filter((section) => !released(access.sections, section))
  return withdrawn.length ? { withdrawn } : {}
}

function sourcesOf(db: DatabaseSync, owner: string, session: string): SessionSource[] {
  return db
    .prepare(
      'SELECT contextId,mode,fixed,prepared,created,updated FROM session_sources WHERE owner=? AND session=? ORDER BY created,rowid'
    )
    .all(owner, session)
    .flatMap((row) => {
      const link = rowOf(listRow, row)
      const context = link && contextOf(db, link.contextId)
      if (!link || !context) return []
      const prepared = preparedOf(link.prepared)
      const source = rowOf(sessionSourceSchema, {
        session,
        contextId: link.contextId,
        projectId: context.projectId,
        project: projectPath(db, context.projectId),
        foreign: context.projectId !== owner,
        title: context.title,
        state: context.state,
        current: context.revision,
        mode: link.mode,
        ...(link.fixed === null ? {} : { fixed: link.fixed }),
        ...(prepared && { prepared }),
        grant: grantState(db, session, link.contextId),
        ...withdrawnOf(db, owner, session, link.contextId),
        created: link.created,
        updated: link.updated
      })
      return source ? [source] : []
    })
}

const candidateRow = v.object({ id: text, projectId: text, title: text, state: lifecycleStateSchema, revision: number })
const milestoneRow = v.object({ revision: number, name: text })
/** Alle Stände aller Projekte außer dem Schreibziel der Session; zuerst die des eigenen Projekts. */
function candidatesOf(db: DatabaseSync, owner: string, session: string) {
  return db
    .prepare(
      'SELECT c.contextId AS id,c.projectId,r.title,c.state,c.revision FROM contexts c JOIN revisions r ' +
        'ON r.contextId=c.contextId AND r.revision=c.revision ORDER BY c.projectId<>?,c.projectId,c.created,c.rowid'
    )
    .all(owner)
    .flatMap((row) => {
      const candidate = rowOf(candidateRow, row)
      if (!candidate || target(db, session, candidate.id)) return []
      const milestones = db
        .prepare('SELECT revision,name FROM milestones WHERE contextId=? ORDER BY revision')
        .all(candidate.id)
        .flatMap((item) => rowOf(milestoneRow, item) ?? [])
      const project = projectPath(db, candidate.projectId)
      return [{ ...candidate, project, foreign: candidate.projectId !== owner, milestones }]
    })
}

export function sources(db: DatabaseSync, { projectId, session }: Op<'sources'>) {
  if (!known(db, projectId)) return refuse('not-found')
  const uses = db
    .prepare(
      'SELECT session,contextId,revision,sections,commandId,outcome,at FROM source_uses WHERE owner=? AND session=? ORDER BY at,rowid'
    )
    .all(projectId, session)
    .map((row) => {
      const sections: unknown = JSON.parse(String(row['sections']))
      return rowOf(sourceUseSchema, { ...row, sections })
    })
  return {
    sources: sourcesOf(db, projectId, session),
    uses: [...uses, ...deletedUses(db, projectId, session)],
    candidates: candidatesOf(db, projectId, session)
  }
}

/** Belegte Verwendungen gelöschter Quellen (72), ohne Abschnitte: Sie erscheinen als „Quelle gelöscht“. */
function deletedUses(db: DatabaseSync, owner: string, session: string) {
  return deletedRefsOf(db, owner, ['source']).flatMap(({ session: used, contextId, revision, outcome }) =>
    used === session && revision && outcome
      ? [{ session, contextId, revision, sections: [], commandId: contextId, outcome, at: 0 }]
      : []
  )
}

/** Die heute lesbaren Abschnitte einer Fassung, gleich wie sie ein freigegebener Agent liest. */
export function sectionsAt(
  db: DatabaseSync,
  projectId: string,
  contextId: string,
  revision: number,
  as?: { recipient: AgentRecipient; at: number }
): SourceSection[] | undefined {
  const content = revisionOf(db, projectId, contextId, revision)
  if ('reason' in content) return undefined
  const visible = visibleContent(db, contextId, as, content)
  const rights = accessOf(db, { op: 'access', projectId, id: contextId })
  if ('reason' in rights) return undefined
  const entries = visible.entries.flatMap((entry) => rowOf(v.object({ id: text, section: text, text }), entry) ?? [])
  return sourceSections(entries, structureOf(db, contextId), rights.sections)
}

export function sourcePreview(db: DatabaseSync, { projectId, session, contextId }: Op<'source-preview'>) {
  const link = linkOf(db, projectId, session, contextId)
  const context = contextOf(db, contextId)
  if (!link || !context) return refuse('not-found')
  const revision = loadRevision({
    mode: link.mode,
    current: context.revision,
    ...(link.fixed !== null && { fixed: link.fixed })
  })
  const sections = sectionsAt(db, context.projectId, contextId, revision)
  if (!sections) return refuse('not-found')
  return { contextId, title: context.title, project: projectPath(db, context.projectId), revision, sections }
}

export function linkSource(db: DatabaseSync, { projectId, session, contextId, at }: Op<'link-source'>) {
  return transaction(db, () => {
    const context = contextOf(db, contextId)
    if (!known(db, projectId) || !context) return refuse('not-found')
    if (target(db, session, contextId)) return refuse('invalid')
    if (linkOf(db, projectId, session, contextId)) return true
    nextGeneration(db)
    const choice = choiceAtLink(context.state, context.revision)
    const fixed = choice.mode === 'fixed' ? choice.revision : null
    db.prepare('INSERT INTO session_sources VALUES(?,?,?,?,?,NULL,?,?)').run(
      projectId,
      session,
      contextId,
      choice.mode,
      fixed,
      at,
      at
    )
    return true
  })
}

/** Ändert die Versionswahl; eine bestätigte Auswahl einer anderen Fassung verfällt. */
export function chooseSource(db: DatabaseSync, { projectId, session, contextId, choice, at }: Op<'choose-source'>) {
  return transaction(db, () => {
    if (!linkOf(db, projectId, session, contextId)) return refuse('not-found')
    const fixed = choice.mode === 'fixed' ? choice.revision : null
    if (fixed !== null && !db.prepare('SELECT 1 FROM revisions WHERE contextId=? AND revision=?').get(contextId, fixed))
      return refuse('not-found')
    nextGeneration(db)
    db.prepare('UPDATE session_sources SET mode=?,fixed=?,prepared=NULL,updated=? WHERE session=? AND contextId=?').run(
      choice.mode,
      fixed,
      at,
      session,
      contextId
    )
    return true
  })
}

export function unlinkSource(db: DatabaseSync, { projectId, session, contextId, at }: Op<'unlink-source'>) {
  return transaction(db, () => {
    if (!linkOf(db, projectId, session, contextId)) return true
    nextGeneration(db)
    revokeGrants(db, session, contextId, at)
    db.prepare('DELETE FROM session_sources WHERE owner=? AND session=? AND contextId=?').run(
      projectId,
      session,
      contextId
    )
    return true
  })
}

/** Widerruf vor allem anderen: Die bestätigte Auswahl verfällt, alter Inhalt bleibt gesperrt. */
export function revokeSource(db: DatabaseSync, { projectId, session, contextId, at }: Op<'revoke-source'>) {
  return transaction(db, () => {
    if (!linkOf(db, projectId, session, contextId)) return refuse('not-found')
    nextGeneration(db)
    revokeGrants(db, session, contextId, at)
    db.prepare('UPDATE session_sources SET prepared=NULL,updated=? WHERE session=? AND contextId=?').run(
      at,
      session,
      contextId
    )
    return true
  })
}

/** Die gültige Quellfreigabe genau dieser Identität, sonst eine neue: die ausdrückliche Bestätigung. */
function sourceGrant(db: DatabaseSync, contextId: string, who: AgentRecipient, at: number): string {
  const live = db
    .prepare(
      "SELECT grantId FROM grants WHERE contextId=? AND scope='session' AND use='source' AND session=? AND instance=? " +
        'AND agent=? AND account=? AND revoked IS NULL ORDER BY created DESC LIMIT 1'
    )
    .get(contextId, who.session, who.instance, who.agent, who.account)
  const found = rowOf(v.object({ grantId: text }), live)?.grantId
  if (found) return found
  const grantId = randomUUID()
  db.prepare("INSERT INTO grants VALUES(?,?,'session','source',?,?,?,?,?,NULL)").run(
    grantId,
    contextId,
    who.session,
    who.instance,
    who.agent,
    who.account,
    at
  )
  return grantId
}

/**
 * Bestätigt die Auswahl, wie der Nutzer sie sah: dieselbe Fassung, nur angebotene Abschnitte und
 * dieselbe Prüfsumme, sonst `stale`. Gibt die Quelle dafür frei; übermittelt wird nichts.
 */
export function prepareSource(
  db: DatabaseSync,
  { projectId, contextId, recipient, selection, at }: Op<'prepare-source'>
) {
  return transaction(db, () => {
    const preview = sourcePreview(db, { op: 'source-preview', projectId, session: recipient.session, contextId })
    if ('reason' in preview) return preview
    const chosen = selected(preview.sections, selection.sections)
    if (preview.revision !== selection.revision || chosen.length !== new Set(selection.sections).size)
      return refuse('stale')
    if (sourceDigest(preview.revision, chosen) !== selection.digest) return refuse('stale')
    nextGeneration(db)
    const grant = sourceGrant(db, contextId, recipient, at)
    const prepared: Prepared = {
      revision: selection.revision,
      sections: chosen.map((section) => section.section),
      digest: selection.digest,
      grant
    }
    db.prepare('UPDATE session_sources SET prepared=?,updated=? WHERE session=? AND contextId=?').run(
      JSON.stringify(prepared),
      at,
      recipient.session,
      contextId
    )
    return true
  })
}
