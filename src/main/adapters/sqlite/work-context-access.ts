/**
 * Zugriffe im Bestand der Arbeitsstände (Ticket 51): Abschnittsrechte und Freigaben lesen und
 * ändern, und die zentrale Prüfung mit den gespeicherten, heutigen Rechten ausführen. Lesen und
 * Ändern prüfen in derselben Anfrage, also vor jeder Wirkung; Rechte stehen außerhalb der Revisionen,
 * eine frühere Fassung wird mit den heutigen Rechten gefiltert (D25).
 */
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { AccessScope, AccessRequest } from '../../ports/work-context-access'
import type { WorkContextRequest } from '../../ports/work-context-store'
import {
  allowed,
  checkAccess,
  grantSchema,
  sectionRightSchema,
  type AccessPurpose,
  type AccessState,
  type Denied,
  type Grant
} from '../../../shared/work-contexts/access'
import { transaction } from './work-context-schema'
import { nextGeneration, present, refuse, rowOf } from './work-context-rows'

type Op<K> = Extract<AccessRequest | WorkContextRequest, { op: K }>

export const exists = (db: DatabaseSync, projectId: string, id: string) =>
  !!db.prepare('SELECT 1 FROM contexts WHERE projectId=? AND contextId=?').get(projectId, id)

const flags = v.object({ confirm: v.number(), export: v.number() })
/** Die heutigen Abschnittsrechte und alle Freigaben des Stands. */
function stateOf(db: DatabaseSync, id: string): AccessState {
  const sections = db
    .prepare('SELECT section,role,confirm,export FROM section_rights WHERE contextId=? ORDER BY section')
    .all(id)
    .map((row) => {
      const bits = rowOf(flags, row)
      return rowOf(sectionRightSchema, { ...row, confirm: bits?.confirm === 1, export: bits?.export === 1 })
    })
  const grants = db
    .prepare(
      'SELECT grantId AS id,scope,use,session,instance,agent,account,created,revoked FROM grants WHERE contextId=? ORDER BY created,rowid'
    )
    .all(id)
    .map((row) => rowOf(grantSchema, present(row)))
  return { sections: sections.filter((item) => !!item), grants: grants.filter((item) => !!item) }
}

/** Die Entscheidung für einen Stand und, falls genannt, einen Abschnitt. */
export function decide(db: DatabaseSync, id: string, as: AccessScope, purpose: AccessPurpose, section?: string) {
  return checkAccess({ ...as, purpose, section, state: stateOf(db, id) })
}

/** Ein Leser mit `as`: Wer den Stand nicht lesen darf, erfährt nur den Grund. */
export function guardContext(
  db: DatabaseSync,
  id: string,
  as: AccessScope | undefined,
  purpose: AccessPurpose
): Denied | undefined {
  if (!as) return undefined
  const decision = decide(db, id, as, purpose)
  return allowed(decision) ? undefined : decision
}

/**
 * Nur Einträge aus Abschnitten, die der Empfänger heute lesen darf; Konflikte nur zu solchen
 * Einträgen (ihr Vorschlag trägt Text). Ein Konflikt am Titel bleibt, der Titel gehört dem Stand.
 */
export function visibleContent<T extends { entries: unknown[]; conflicts?: unknown[] }>(
  db: DatabaseSync,
  id: string,
  as: AccessScope | undefined,
  content: T
): T {
  if (!as) return content
  const state = stateOf(db, id)
  const readable = (section: string) => allowed(checkAccess({ ...as, purpose: 'read', section, state }))
  const entries = content.entries.filter((entry) => {
    const section = rowOf(v.object({ section: v.string() }), entry)?.section
    return section !== undefined && readable(section)
  })
  if (!content.conflicts) return { ...content, entries }
  const sectionOf = sectionsOf(db, id)
  const conflicts = content.conflicts.filter((conflict) => {
    const entryId = rowOf(conflictRow, conflict)?.entryId
    if (entryId === null || entryId === undefined) return entryId === null
    const section = sectionOf.get(entryId)
    return section !== undefined && readable(section)
  })
  return { ...content, entries, conflicts }
}

const conflictRow = v.object({ entryId: v.nullable(v.string()) })
const sectionRow = v.object({ entryId: v.string(), section: v.string() })
/** Der Abschnitt je Eintrag, auch für gelöschte; er ändert sich nie. */
export function sectionsOf(db: DatabaseSync, id: string) {
  const rows = db.prepare('SELECT entryId,section FROM entries WHERE contextId=?').all(id)
  return new Map(rows.map((row) => rowOf(sectionRow, row)).flatMap((row) => (row ? [[row.entryId, row.section]] : [])))
}

const deny = (cause: Denied['cause']): Denied => ({ reason: 'denied', cause })

/**
 * Ein Agent ändert nur, wenn jeder berührte Abschnitt `apply` erlaubt. Einen Entwurf bestätigen
 * oder einen leeren Vorgang aufzeichnen bleibt beim Nutzer; der Titel gehört keinem Abschnitt.
 * Der Abschnitt eines vorhandenen Eintrags ist der gespeicherte, nie der aus der Anfrage. `propose` und `confirm`
 * ändern keinen bestätigten Inhalt; sie gehen später als offener Beitrag an den Nutzer (61).
 */
export function guardWrite(db: DatabaseSync, request: Op<'update'>): Denied | undefined {
  const { as, id } = request
  if (!as || as.recipient.kind === 'user') return guardContext(db, id, as, 'write')
  const context = guardContext(db, id, as, 'read')
  if (context) return context
  if (request.draftId !== undefined || !request.changes.length) return deny('user-only')
  // Konflikte entscheidet nur der Nutzer (55).
  if (request.resolve?.length || request.reopen?.length) return deny('user-only')
  if (request.title !== undefined) return deny('title-reserved')
  const sectionOf = sectionsOf(db, id)
  for (const change of request.changes) {
    const denied = changeDenied(db, id, as, sectionOf, change)
    if (denied) return denied
  }
  return undefined
}

/** Eine einzelne Änderung: nur mit `apply` im gespeicherten Abschnitt des Eintrags. */
function changeDenied(
  db: DatabaseSync,
  id: string,
  as: AccessScope,
  sectionOf: Map<string, string>,
  change: Op<'update'>['changes'][number]
): Denied | undefined {
  const section =
    change.kind === 'add' ? (sectionOf.get(change.entry.id) ?? change.entry.section) : sectionOf.get(change.id)
  // Ein unbekannter Eintrag hat keinen Abschnitt und damit keine Rechte: privat.
  if (section === undefined) return deny('private')
  const decision = decide(db, id, as, 'write', section)
  if (!allowed(decision)) return decision
  return decision.effect === 'confirm' ? deny('confirmation-required') : undefined
}

export function accessOf(db: DatabaseSync, { projectId, id }: Op<'access'>) {
  return exists(db, projectId, id) ? stateOf(db, id) : refuse('not-found')
}

export function setSectionRight(db: DatabaseSync, { projectId, id, right, at }: Op<'set-section-right'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    nextGeneration(db)
    db.prepare('INSERT OR REPLACE INTO section_rights VALUES(?,?,?,?,?,?)').run(
      id,
      right.section,
      right.role,
      right.confirm ? 1 : 0,
      right.export ? 1 : 0,
      at
    )
    return stateOf(db, id)
  })
}

/**
 * Höchstens ein Schreibziel je Session, auch in den Freigaben (D12): Die gültigen Zielfreigaben der
 * Session an anderen Ständen (`except`) oder an allen Ständen des Projekts entfallen, wie die
 * vorläufige nach einer Ablehnung. Gelöscht statt widerrufen: Ein Widerruf sperrte die Rückkehr zu
 * diesem Stand für immer; ein ausdrücklicher Widerruf des Nutzers bleibt stehen (D54).
 */
export function dropOtherTargets(db: DatabaseSync, session: string, scope: { except: string } | { projectId: string }) {
  const where = 'except' in scope ? 'contextId<>?' : 'contextId IN (SELECT contextId FROM contexts WHERE projectId=?)'
  db.prepare(
    `DELETE FROM grants WHERE scope='session' AND use='target' AND session=? AND revoked IS NULL AND ${where}`
  ).run(session, 'except' in scope ? scope.except : scope.projectId)
}

/** Schreibt eine Sessionfreigabe; eine Zielfreigabe löst die bisherige der Session ab. */
export function insertSessionGrant(db: DatabaseSync, contextId: string, grant: Grant) {
  const { id, use, session, instance, agent, account, created } = grant
  if (use === 'target' && session) dropOtherTargets(db, session, { except: contextId })
  db.prepare("INSERT INTO grants VALUES(?,?,'session',?,?,?,?,?,?,NULL)").run(
    id,
    contextId,
    use,
    session ?? null,
    instance ?? null,
    agent,
    account,
    created
  )
}

export function grant(db: DatabaseSync, { projectId, id, grant: input, at }: Op<'grant'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    nextGeneration(db)
    const { session, instance, agent, account } = input.recipient
    // Ein Dauerrecht bindet nur Agent und Konto; es gilt über Sessions hinweg und nur lesend.
    const bound = input.scope === 'session' ? [session, instance] : [null, null]
    const grantId = randomUUID()
    if (input.scope === 'session' && input.use === 'target' && session) dropOtherTargets(db, session, { except: id })
    db.prepare('INSERT INTO grants VALUES(?,?,?,?,?,?,?,?,?,NULL)').run(
      grantId,
      id,
      input.scope,
      input.use,
      ...bound,
      agent,
      account,
      at
    )
    return stateOf(db, id).grants.find((item) => item.id === grantId)
  })
}

export function revoke(db: DatabaseSync, { projectId, id, grantId, at }: Op<'revoke'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    if (!db.prepare('SELECT 1 FROM grants WHERE grantId=? AND contextId=?').get(grantId, id)) return refuse('not-found')
    nextGeneration(db)
    db.prepare('UPDATE grants SET revoked=? WHERE grantId=? AND revoked IS NULL').run(at, grantId)
    return stateOf(db, id).grants.find((item) => item.id === grantId)
  })
}

export function check(db: DatabaseSync, { projectId, id, as, purpose, section }: Op<'check'>) {
  if (!exists(db, projectId, id)) return refuse('not-found')
  return decide(db, id, as, purpose, section)
}
