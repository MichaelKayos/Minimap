/**
 * Sessions und Verwendungen im Bestand der Arbeitsstände (Ticket 58). Je Session höchstens ein
 * Schreibziel (D12); eine Beziehung bleibt nach Entfernen des Anhangs als Startort oder früherer
 * Bezug stehen. Die Prüfung vor dem Versand ist eine Transaktion: Zustand, Fassung, Prüfsumme,
 * Identität, Freigabe, Lesen als Agent und Vormerken der Verwendung. Ein Widerruf oder eine andere
 * Identität wird nie durch eine neue Freigabe überdeckt (D54, ADR 0029).
 */
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { SessionRequest } from '../../ports/work-context-sessions'
import {
  allowed,
  checkAccess,
  type AccessState,
  type AgentRecipient,
  type Grant
} from '../../../shared/work-contexts/access'
import { workContextSchema, type WorkContext } from '../../../shared/work-contexts/model'
import { baseContext, baseDigest } from '../../../shared/work-contexts/base-context'
import { lifecycleBlocks } from '../../../shared/work-contexts/lifecycle'
import { contextUseSchema, sessionLinkSchema } from '../../../shared/work-contexts/session-links'
import { transaction } from './work-context-schema'
import { nextGeneration, present, read, refuse, rowOf } from './work-context-rows'
import { accessOf, exists, insertSessionGrant, dropOtherTargets } from './work-context-access'
import { stateOf as lifecycleState } from './work-context-lifecycle'
import { structureOf } from './work-context-structure'
import { dropSource } from './work-context-sources'
import { deletedRefsOf, settleDeletedTarget } from './work-context-deleted-refs'

type Op<K> = Extract<SessionRequest, { op: K }>

const flags = v.object({ origin: v.number() })
const linkColumns =
  'SELECT l.session,l.contextId,l.origin,l.role,l.attachedRevision,l.attachedDigest,l.instance,l.account,l.created,l.updated ' +
  'FROM session_links l JOIN contexts c ON c.contextId=l.contextId WHERE c.projectId=?'

/** Eine Zeile als Beziehung; der Anhang besteht nur mit Fassung und Prüfsumme. */
function linkOf(row: Record<string, unknown>) {
  const { attachedRevision, attachedDigest, ...rest } = row
  const attached =
    attachedRevision === null || attachedRevision === undefined
      ? {}
      : { attached: { revision: attachedRevision, digest: attachedDigest } }
  return rowOf(sessionLinkSchema, { ...rest, origin: rowOf(flags, row)?.origin === 1, ...attached })
}

export function sessionLinks(db: DatabaseSync, { projectId }: Op<'session-links'>) {
  const links = db
    .prepare(linkColumns + ' ORDER BY l.created,l.rowid')
    .all(projectId)
    .map((row) => linkOf(row))
  const uses = db
    .prepare(
      'SELECT u.session,u.contextId,u.revision,u.commandId,u.outcome,u.at FROM context_uses u ' +
        'JOIN contexts c ON c.contextId=u.contextId WHERE c.projectId=? ORDER BY u.at,u.rowid'
    )
    .all(projectId)
    .map((row) => rowOf(contextUseSchema, row))
  return { links, uses, deleted: deletedRefsOf(db, projectId, ['target', 'base', 'continuation']) }
}

export function attachSession(db: DatabaseSync, { projectId, id, link, at }: Op<'attach-session'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    nextGeneration(db)
    // Höchstens ein Schreibziel je Session: Alle anderen Beziehungen werden früher zugeordnet.
    db.prepare(
      "UPDATE session_links SET role='none',attachedRevision=NULL,attachedDigest=NULL,updated=? WHERE session=? AND contextId<>?"
    ).run(at, link.session, id)
    dropOtherTargets(db, link.session, { except: id })
    // Ein Stand ist nie zugleich Ziel und Quelle derselben Session (D12, Ticket 63).
    dropSource(db, link.session, id)
    settleDeletedTarget(db, link.session)
    const known = db.prepare('SELECT origin FROM session_links WHERE session=? AND contextId=?').get(link.session, id)
    const attached = link.attached ? [link.attached.revision, link.attached.digest] : [null, null]
    if (known)
      db.prepare(
        "UPDATE session_links SET role='target',attachedRevision=?,attachedDigest=?,instance=?,account=?,updated=? WHERE session=? AND contextId=?"
      ).run(...attached, link.instance, link.account, at, link.session, id)
    else
      db.prepare("INSERT INTO session_links VALUES(?,?,?,'target',?,?,?,?,?,?)").run(
        link.session,
        id,
        link.origin ? 1 : 0,
        ...attached,
        link.instance,
        link.account,
        at,
        at
      )
    return true
  })
}

export function detachSession(db: DatabaseSync, { projectId, session, at }: Op<'detach-session'>) {
  return transaction(db, () => {
    nextGeneration(db)
    db.prepare(
      "UPDATE session_links SET role='none',attachedRevision=NULL,attachedDigest=NULL,updated=? " +
        'WHERE session=? AND contextId IN (SELECT contextId FROM contexts WHERE projectId=?)'
    ).run(at, session, projectId)
    dropOtherTargets(db, session, { projectId })
    settleDeletedTarget(db, session)
    return true
  })
}

/**
 * Die Sessionfreigabe, die „Mit Kontext senden“ erteilt, bevor sie geschrieben wird; als `source`
 * nur lesend (Fortsetzung, Ticket 70: Der neue Chat liest die Übergabe, sein Schreibziel wählt er selbst).
 */
const provisionalGrant = (recipient: AgentRecipient, at: number, use: Grant['use'] = 'target'): Grant => ({
  id: randomUUID(),
  scope: 'session',
  use,
  session: recipient.session,
  instance: recipient.instance,
  agent: recipient.agent,
  account: recipient.account,
  created: at
})

const deny = (cause: 'paused' | 'closed' | 'identity-changed' | 'revoked') => ({ reason: 'denied' as const, cause })

/**
 * Die heutige Freigabe des Empfängers. Nur ohne jede Freigabe bestätigt ein ausdrücklicher Auftrag eine
 * neue (`grant`, noch nicht geschrieben); Widerruf und Wechsel bleiben als `denied`.
 */
export function recipientGrant(
  db: DatabaseSync,
  { projectId, id }: { projectId: string; id: string },
  recipient: AgentRecipient,
  at: number,
  use: Grant['use'] = 'target'
) {
  const state = accessOf(db, { op: 'access', projectId, id })
  if ('reason' in state) return state
  const decision = checkAccess({ recipient, purpose: 'read', at, state })
  if (!allowed(decision) && decision.cause !== 'no-grant') return { denied: decision }
  return { state, grant: allowed(decision) ? undefined : provisionalGrant(recipient, at, use) }
}

type Reservation = Op<'reserve-context'>['reservation']

/** Wiederholter Auftrag, Lebenszyklus, Anhang und Identität: was vor dem Lesen schon entscheidet. */
function beforeRead(db: DatabaseSync, id: string, reservation: Reservation) {
  const { session, recipient, revision, digest, commandId } = reservation
  if (db.prepare('SELECT 1 FROM context_uses WHERE session=? AND commandId=?').get(session, commandId))
    return { kind: 'repeat' }
  const blocked = lifecycleBlocks(lifecycleState(db, id), 'other')
  if (blocked) return deny(blocked)
  const row = db.prepare('SELECT * FROM session_links WHERE session=? AND contextId=?').get(session, id)
  const link = row && linkOf(row)
  if (!link || link.role !== 'target' || link.attached?.revision !== revision || link.attached.digest !== digest)
    return refuse('stale')
  if (link.instance !== recipient.instance || link.account !== recipient.account) return deny('identity-changed')
  return undefined
}

/** Der Inhalt in genau der angehängten Fassung, sonst warum nicht. */
function attachedContent(db: DatabaseSync, projectId: string, id: string, revision: number) {
  const stored = read(db, projectId, id)
  if ('reason' in stored) return stored
  const content = rowOf(workContextSchema, stored)
  return content && content.revision === revision ? { content } : refuse('stale')
}

/** Der Grundkontext, wie dieser Agent ihn mit den heutigen Rechten (und der vorläufigen Freigabe) liest. */
function readableBase(
  db: DatabaseSync,
  id: string,
  { recipient, at }: Reservation & { at: number },
  { state, grant }: { state: AccessState; grant: Grant | undefined },
  entries: WorkContext['entries']
) {
  const as = { ...state, grants: grant ? [...state.grants, grant] : state.grants }
  const readable = (section: string) => allowed(checkAccess({ recipient, purpose: 'read', at, section, state: as }))
  return baseContext(
    entries.filter((entry) => readable(entry.section)),
    structureOf(db, id),
    state.sections
  )
}

/** Die Prüfung vor dem Versand; liefert den Grundkontext, wie dieser Agent ihn heute lesen darf. */
export function reserveContext(db: DatabaseSync, { projectId, id, reservation, at }: Op<'reserve-context'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    const { session, recipient, revision, digest, commandId } = reservation
    const early = beforeRead(db, id, reservation)
    if (early) return early
    const found = attachedContent(db, projectId, id, revision)
    if ('reason' in found) return found
    const access = recipientGrant(db, { projectId, id }, recipient, at)
    if ('reason' in access) return access
    if ('denied' in access) return access.denied
    // Gelesen wird als dieser Agent mit den heutigen Rechten, geschrieben erst nach allen Prüfungen.
    const base = readableBase(db, id, { ...reservation, at }, access, found.content.entries)
    if (baseDigest(base) !== digest) return refuse('stale')
    nextGeneration(db)
    const { grant } = access
    if (grant) insertSessionGrant(db, id, grant)
    db.prepare("INSERT INTO context_uses VALUES(?,?,?,?,'pending',?,?)").run(
      session,
      commandId,
      id,
      revision,
      grant?.id ?? null,
      at
    )
    return { kind: 'ready', title: found.content.title, revision, base }
  })
}

const hasTable = (db: DatabaseSync, name: string) =>
  !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)

/**
 * Rechnet beim Öffnen jeden noch vorgemerkten Grundkontext als ungewiss ab (wie 70): Ein Versand aus
 * einem früheren Lauf hat sein Ergebnis nicht mehr gemeldet. Der Anhang ist verbraucht wie nach einer
 * ungewissen Antwort, nichts wird wiederholt (D22). Ebenso die vorgemerkten Wissensquellen (63);
 * deren Auswahl ist schon bei der Vormerkung verbraucht.
 */
export function settleOrphanedUses(db: DatabaseSync) {
  if (hasTable(db, 'context_uses')) {
    db.prepare(
      'UPDATE session_links SET attachedRevision=NULL,attachedDigest=NULL WHERE EXISTS(SELECT 1 FROM context_uses u ' +
        "WHERE u.outcome='pending' AND u.session=session_links.session AND u.contextId=session_links.contextId)"
    ).run()
    db.prepare("UPDATE context_uses SET outcome='unclear' WHERE outcome='pending'").run()
  }
  if (hasTable(db, 'source_uses')) db.prepare("UPDATE source_uses SET outcome='unclear' WHERE outcome='pending'").run()
}

const useRow = v.object({ grantId: v.optional(v.string()) })
export function settleContext(
  db: DatabaseSync,
  { projectId, id, session, commandId, outcome, at }: Op<'settle-context'>
) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    const row = db
      .prepare("SELECT grantId FROM context_uses WHERE session=? AND commandId=? AND contextId=? AND outcome='pending'")
      .get(session, commandId, id)
    if (!row) return refuse('not-found')
    nextGeneration(db)
    if (outcome === 'refused') {
      // Nichts ging hinaus: Vormerkung und die eben erteilte Freigabe entfallen, der Anhang bleibt.
      const grantId = rowOf(useRow, present(row))?.grantId
      db.prepare('DELETE FROM context_uses WHERE session=? AND commandId=?').run(session, commandId)
      // Ein inzwischen erklärter Widerruf bleibt stehen: Er geht jeder späteren Bestätigung vor (D54).
      if (grantId) db.prepare('DELETE FROM grants WHERE grantId=? AND revoked IS NULL').run(grantId)
      return true
    }
    db.prepare('UPDATE context_uses SET outcome=?,at=? WHERE session=? AND commandId=?').run(
      outcome,
      at,
      session,
      commandId
    )
    // Einmalig: Nach Versand oder ungewissem Ausgang ist der Anhang verbraucht, nichts wird wiederholt.
    db.prepare(
      'UPDATE session_links SET attachedRevision=NULL,attachedDigest=NULL,updated=? WHERE session=? AND contextId=?'
    ).run(at, session, id)
    return true
  })
}
