/**
 * Lebenszyklus und Verknüpfungen im Bestand (Ticket 57). Der Zustand steht am Stand außerhalb der
 * Revisionen; ein Wechsel ergibt keine Revision und lässt Freigaben, Entwürfe und Sessions
 * unberührt. Die Sperre prüft `update` in derselben Transaktion wie die Wirkung: pausiert schreibt
 * nur der Nutzer selbst, abgeschlossen und archiviert niemand.
 */
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { WorkContextRequest } from '../../ports/work-context-store'
import type { Denied } from '../../../shared/work-contexts/access'
import {
  lifecycleBlocks,
  lifecycleStateSchema,
  nextLifecycle,
  type LifecycleState
} from '../../../shared/work-contexts/lifecycle'
import { LINK_LIMITS } from '../../../shared/work-contexts/links'
import { transaction } from './work-context-schema'
import { nextGeneration, present, read, refuse, rowOf } from './work-context-rows'
import { exists } from './work-context-access'

type Op<K> = Extract<WorkContextRequest, { op: K }>

const stateRow = v.object({
  state: lifecycleStateSchema,
  previous: v.nullable(v.picklist(['active', 'paused', 'completed']))
})
function lifecycleOf(db: DatabaseSync, id: string) {
  return rowOf(stateRow, db.prepare('SELECT state,previous FROM contexts WHERE contextId=?').get(id))
}

/** Der Zustand eines Stands; ohne Zeile `active`. */
export const stateOf = (db: DatabaseSync, id: string): LifecycleState => lifecycleOf(db, id)?.state ?? 'active'

/**
 * Ob der Zustand eine Änderung des Inhalts sperrt. Als Nutzer zählt nur, wer als Nutzer zugreift
 * und mit Herkunft `user` schreibt: Eine Automatik ohne Empfänger ruht in der Pause ebenso.
 */
export function guardLifecycle(db: DatabaseSync, request: Op<'update'>): Denied | undefined {
  const user = (!request.as || request.as.recipient.kind === 'user') && request.provenance.origin === 'user'
  const cause = lifecycleBlocks(stateOf(db, request.id), user ? 'user' : 'other')
  return cause && { reason: 'denied', cause }
}

/** Entwürfe und Struktur ändert der Nutzer; abgeschlossen und archiviert erst nach dem Zurückholen. */
export function closed(db: DatabaseSync, id: string): Denied | undefined {
  const cause = lifecycleBlocks(stateOf(db, id), 'user')
  return cause && { reason: 'denied', cause }
}

export function setState(db: DatabaseSync, { projectId, id, action }: Op<'set-state'>) {
  return transaction(db, () => {
    const now = exists(db, projectId, id) ? lifecycleOf(db, id) : undefined
    if (!now) return refuse('not-found')
    const next = nextLifecycle({ state: now.state, previous: now.previous ?? undefined }, action)
    if (!next) return refuse('invalid')
    nextGeneration(db)
    db.prepare('UPDATE contexts SET state=?,previous=? WHERE contextId=?').run(next.state, next.previous ?? null, id)
    return read(db, projectId, id)
  })
}

const linkColumns = 'linkId AS id,kind,ref,checkoutId AS checkout,version,created'
const linksOf = (db: DatabaseSync, id: string) =>
  db.prepare(`SELECT ${linkColumns} FROM links WHERE contextId=? ORDER BY created,rowid`).all(id).map(present)
const linkById = (db: DatabaseSync, id: string, linkId: string) => {
  const row = db.prepare(`SELECT ${linkColumns} FROM links WHERE contextId=? AND linkId=?`).get(id, linkId)
  return row && present(row)
}

export function links(db: DatabaseSync, { projectId, id }: Op<'links'>) {
  return exists(db, projectId, id) ? linksOf(db, id) : refuse('not-found')
}

const countRow = v.object({ count: v.number() })
export function link(db: DatabaseSync, { projectId, id, link: input, at }: Op<'link'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    const same = db
      .prepare('SELECT linkId FROM links WHERE contextId=? AND kind=? AND ref=?')
      .get(id, input.kind, input.ref)
    if (same) return linkById(db, id, String(same['linkId']))
    const count = rowOf(countRow, db.prepare('SELECT count(*) AS count FROM links WHERE contextId=?').get(id))?.count
    if ((count ?? 0) >= LINK_LIMITS.links) return refuse('invalid')
    nextGeneration(db)
    const linkId = randomUUID()
    db.prepare('INSERT INTO links VALUES(?,?,?,?,?,?,?)').run(
      linkId,
      id,
      input.kind,
      input.ref,
      input.checkout ?? null,
      input.version ?? null,
      at
    )
    return linkById(db, id, linkId)
  })
}

export function unlink(db: DatabaseSync, { projectId, id, linkId }: Op<'unlink'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    nextGeneration(db)
    db.prepare('DELETE FROM links WHERE contextId=? AND linkId=?').run(id, linkId)
    return true
  })
}

export function confirmLink(db: DatabaseSync, { projectId, id, linkId, checkout, version }: Op<'confirm-link'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id) || !linkById(db, id, linkId)) return refuse('not-found')
    nextGeneration(db)
    db.prepare('UPDATE links SET checkoutId=?,version=? WHERE contextId=? AND linkId=?').run(
      checkout ?? null,
      version ?? null,
      id,
      linkId
    )
    return linkById(db, id, linkId)
  })
}
