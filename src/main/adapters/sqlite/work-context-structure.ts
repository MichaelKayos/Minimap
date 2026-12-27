/**
 * Struktur im Bestand der Arbeitsstände (Ticket 54): Abschnitte mit Art, Name, Reihenfolge,
 * Sichtbarkeit und Grundkontext. Sie stehen außerhalb der Revisionen und hängen am stabilen
 * Schlüssel, den auch Einträge und Rechte tragen; keine Änderung hier berührt Inhalt oder Rechte.
 * Eine Vorlage wird beim Anlegen kopiert, in derselben Transaktion wie die erste Revision.
 */
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import * as v from 'valibot'
import type { StructureRequest } from '../../ports/work-context-structure'
import { sectionLayoutSchema, SECTION_LIMITS, type SectionLayout } from '../../../shared/work-contexts/structure'
import { isSectionKind, templateSections, type TemplateId } from '../../../shared/work-contexts/templates'
import { transaction } from './work-context-schema'
import { nextGeneration, present, refuse, rowOf } from './work-context-rows'
import { exists } from './work-context-access'

type Op<K> = Extract<StructureRequest, { op: K }>

const flags = v.object({ hidden: v.number(), base: v.number() })
/** Die Abschnitte mit Zeile in ihrer Reihenfolge. */
export function structureOf(db: DatabaseSync, id: string): SectionLayout[] {
  return db
    .prepare('SELECT section,kind,name,hidden,base FROM sections WHERE contextId=? ORDER BY position,rowid')
    .all(id)
    .map((row) => {
      const bits = rowOf(flags, row)
      return rowOf(sectionLayoutSchema, { ...present(row), hidden: bits?.hidden === 1, base: bits?.base === 1 })
    })
    .filter((item) => !!item)
}

const insert = 'INSERT INTO sections VALUES(?,?,?,?,?,?,?,?)'

/** Legt die Abschnitte und Rechte einer Vorlage an; nur beim Anlegen eines Stands. */
export function applyTemplate(db: DatabaseSync, id: string, template: TemplateId, at: number) {
  const section = db.prepare(insert)
  const right = db.prepare('INSERT INTO section_rights VALUES(?,?,?,?,?,?)')
  templateSections(template).forEach((item, position) => {
    section.run(id, item.section, item.section, null, position, item.hidden ? 1 : 0, item.base ? 1 : 0, at)
    const { role, confirm, export: exported } = item.right
    right.run(id, item.section, role, confirm ? 1 : 0, exported ? 1 : 0, at)
  })
}

const countRow = v.object({ count: v.number() })
const count = (db: DatabaseSync, id: string) =>
  rowOf(countRow, db.prepare('SELECT count(*) AS count FROM sections WHERE contextId=?').get(id))?.count ?? 0

/** Ein Abschnitt ohne Zeile, etwa einer aus der Zeit vor Ticket 54, kommt als eigener ans Ende. */
function ensure(db: DatabaseSync, id: string, section: string, at: number): boolean {
  if (db.prepare('SELECT 1 FROM sections WHERE contextId=? AND section=?').get(id, section)) return true
  if (count(db, id) >= SECTION_LIMITS.sections) return false
  db.prepare(insert).run(id, section, isSectionKind(section) ? section : 'custom', null, count(db, id), 0, 0, at)
  return true
}

/** Schreibt in einer Transaktion, wenn der Stand zum Projekt gehört; liefert die neue Struktur. */
function change(db: DatabaseSync, projectId: string, id: string, work: () => boolean) {
  return transaction(db, () => {
    if (!exists(db, projectId, id)) return refuse('not-found')
    if (!work()) return refuse('invalid')
    nextGeneration(db)
    return structureOf(db, id)
  })
}

export function structure(db: DatabaseSync, { projectId, id }: Op<'structure'>) {
  return exists(db, projectId, id) ? structureOf(db, id) : refuse('not-found')
}

export function setSection(db: DatabaseSync, { projectId, id, change: next, at }: Op<'set-section'>) {
  return change(db, projectId, id, () => {
    if (!ensure(db, id, next.section, at)) return false
    db.prepare('UPDATE sections SET name=?,hidden=?,base=?,changed=? WHERE contextId=? AND section=?').run(
      next.name ?? null,
      next.hidden ? 1 : 0,
      next.base ? 1 : 0,
      at,
      id,
      next.section
    )
    return true
  })
}

export function moveSection(db: DatabaseSync, { projectId, id, section, position, at }: Op<'move-section'>) {
  return change(db, projectId, id, () => {
    if (!ensure(db, id, section, at)) return false
    const order = structureOf(db, id).map((item) => item.section)
    const others = order.filter((key) => key !== section)
    others.splice(Math.min(position, others.length), 0, section)
    const renumber = db.prepare('UPDATE sections SET position=? WHERE contextId=? AND section=?')
    others.forEach((key, index) => renumber.run(index, id, key))
    return true
  })
}

/** Ein eigener Abschnitt mit neuem Schlüssel: privat, Bestätigung nötig, ohne Export und Grundkontext. */
export function addSection(db: DatabaseSync, { projectId, id, name, at }: Op<'add-section'>) {
  return change(db, projectId, id, () => {
    const position = count(db, id)
    if (position >= SECTION_LIMITS.sections) return false
    const section = `own-${randomUUID().replaceAll('-', '')}`
    db.prepare(insert).run(id, section, 'custom', name, position, 0, 0, at)
    db.prepare('INSERT OR REPLACE INTO section_rights VALUES(?,?,?,1,0,?)').run(id, section, 'private', at)
    return true
  })
}
