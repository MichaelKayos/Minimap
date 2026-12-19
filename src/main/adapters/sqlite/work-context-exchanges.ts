/**
 * Austauschfassungen im Bestand (Ticket 67). Der Inhalt für den Export entsteht in einer Lesung aus
 * dem aktuellen Inhalt, der Struktur und den heutigen Rechten (`admitForExport`); private und nicht
 * freigegebene Abschnitte verlassen diese Datei nur als Schlüssel. Je Stand und Arbeitskopie eine Zeile
 * mit der letzten bestätigten Fassung (`base`) und einem offenen Versuch (`pending`), beide als JSON
 * ohne Text. Die Arbeitskopie ist eine Kennung ohne Fremdschlüssel, wie bei Zuordnungen.
 */
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { ExchangeRequest } from '../../ports/work-context-exchanges'
import { entrySchema } from '../../../shared/work-contexts/entries'
import { admitForExport, exchangeRecordSchema, type ExchangeRecord } from '../../../shared/work-contexts/exchange'
import { transaction } from './work-context-schema'
import { nextGeneration, read, refuse, rowOf } from './work-context-rows'
import { accessOf, exists } from './work-context-access'
import { structureOf } from './work-context-structure'

type Op<K> = Extract<ExchangeRequest, { op: K }>

const text = v.string()
const recordRow = v.object({ checkoutId: text, base: v.nullable(text), pending: v.nullable(text), updated: v.number() })
const contentRow = v.object({ title: text, revision: v.number(), entries: v.array(entrySchema) })

/** JSON einer Spalte; unlesbar gilt als Fehler des Bestands. */
function parsed(value: string | null): unknown {
  if (value === null) return undefined
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function recordOf(db: DatabaseSync, id: string, checkoutId: string): ExchangeRecord | undefined {
  const found = rowOf(
    recordRow,
    db
      .prepare('SELECT checkoutId,base,pending,updated FROM exchanges WHERE contextId=? AND checkoutId=?')
      .get(id, checkoutId)
  )
  if (!found) return undefined
  const base = parsed(found.base)
  const pending = parsed(found.pending)
  return rowOf(exchangeRecordSchema, {
    checkoutId: found.checkoutId,
    ...(base !== undefined && { base }),
    ...(pending !== undefined && { pending }),
    updated: found.updated
  })
}

export function exchangeMaterial(db: DatabaseSync, { projectId, id, checkoutId, at }: Op<'exchange-material'>) {
  const content = read(db, projectId, id)
  if ('reason' in content) return content
  const access = accessOf(db, { op: 'access', projectId, id })
  if ('reason' in access) return access
  const { title, revision, entries } = rowOf(contentRow, content) ?? { title: '', revision: 1, entries: [] }
  const admitted = admitForExport(entries, structureOf(db, id), access, at)
  const record = recordOf(db, id, checkoutId)
  return { title, revision, ...admitted, ...(record && { record }) }
}

const UPSERT =
  'INSERT INTO exchanges(contextId,checkoutId,base,pending,updated) VALUES(?,?,NULL,?,?) ' +
  'ON CONFLICT(contextId,checkoutId) DO UPDATE SET pending=excluded.pending,updated=excluded.updated'

export function beginExchange(db: DatabaseSync, { projectId, id, checkoutId, attempt, at }: Op<'begin-exchange'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    // Ein offener Versuch wird erst abgeglichen; nie zwei zugleich.
    if (recordOf(db, id, checkoutId)?.pending) return refuse('stale')
    nextGeneration(db)
    db.prepare(UPSERT).run(id, checkoutId, JSON.stringify(attempt), at)
    return true
  })
}

export function settleExchange(db: DatabaseSync, { projectId, id, checkoutId, settlement, at }: Op<'settle-exchange'>) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    const pending = recordOf(db, id, checkoutId)?.pending
    if (!pending) return true
    nextGeneration(db)
    const { revision, sections, derivations, digest, agreed } = pending
    const written = settlement.kind === 'written' && {
      revision,
      sections,
      derivations,
      digest,
      ...(agreed && { agreed }),
      version: settlement.version
    }
    const base = written ? JSON.stringify(written) : undefined
    const update = base
      ? db.prepare('UPDATE exchanges SET base=?,pending=NULL,updated=? WHERE contextId=? AND checkoutId=?')
      : db.prepare('UPDATE exchanges SET pending=NULL,updated=? WHERE contextId=? AND checkoutId=?')
    if (base) update.run(base, at, id, checkoutId)
    else update.run(at, id, checkoutId)
    return true
  })
}
