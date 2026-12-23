import { it, expect } from 'vitest'
import {
  newField,
  planType,
  objectTypes,
  readObjects,
  fieldIssue,
  valueIssue,
  type ObjectModel
} from '@src/shared/studio/ecs-objects'
const field = { ...newField(), title: 'Absender', required: true }
const request = { id: crypto.randomUUID(), title: 'Kundenanfrage', fields: [field] }
const entry = {
  id: crypto.randomUUID(),
  title: 'Anfrage',
  revision: 1,
  type: request.id,
  values: { [field.id]: 'Erika' }
}
const model: ObjectModel = { types: [request], entries: [entry] }
it('prüft beim Import Namen, global eindeutige Kennungen, Feldzuordnung und Pflichtwerte', () => {
  const duplicate = { ...request, id: crypto.randomUUID(), title: ' kundenanfrage ', fields: [] }
  const other = { ...duplicate, title: 'Weitere', fields: [field] }
  const anotherField = { ...field, id: crypto.randomUUID() }
  const invalid: ObjectModel[] = [
    { ...model, types: [request, duplicate] },
    { ...model, types: [request, other] },
    { ...model, types: [{ ...request, fields: [field, anotherField] }] },
    { ...model, entries: [{ ...entry, id: field.id }] },
    { ...model, entries: [{ ...entry, values: {} }] },
    { ...model, entries: [{ ...entry, values: { ...entry.values, [anotherField.id]: 'unbekannt' } }] },
    { ...model, types: [{ ...request, fields: [{ ...field, kind: 'status' }] }] }
  ]
  for (const item of invalid) expect(readObjects(JSON.stringify(item))).toBeUndefined()
})
it('erlaubt nur Verweise auf vorhandene Einträge des gewählten Typs', () => {
  const link = { ...newField(), title: 'Kontakt', kind: 'reference' as const, target: request.id }
  const ticket = { id: crypto.randomUUID(), title: 'Ticket', fields: [link] }
  const row = { ...entry, id: crypto.randomUUID(), type: ticket.id, values: { [link.id]: entry.id } }
  const data = { types: [request, ticket], entries: [entry, row] }
  expect(readObjects(JSON.stringify(data))).toEqual(data)
  expect(readObjects(JSON.stringify({ ...data, entries: [row] }))).toBeUndefined()
  expect(readObjects(JSON.stringify({ ...data, types: [ticket], entries: [] }))).toBeUndefined()
})
it('erhält Werte beim Umbenennen und verlangt Zustimmung beim Löschen', () => {
  const renamed = planType(model, { ...request, fields: [{ ...field, title: 'Kontakt' }] })
  const saved = renamed.save(false)
  expect(saved).toContain('Erika')
  expect(objectTypes(saved ?? '')).toEqual([{ id: request.id, title: request.title }])
  const removed = planType(model, { ...request, fields: [] })
  expect(removed.affected).toEqual(['Anfrage'])
  expect(removed.save(false)).toBeUndefined()
  expect(removed.save(true)).not.toContain('Erika')
  expect(planType(model, { ...request, fields: [{ ...field, kind: 'date' }] }).missing.has(field.id)).toBe(true)
})
it('prüft Status, Frist, Querverweis und Namen am Feld', () => {
  const linked = { ...newField(), title: 'Kontakt', kind: 'reference' as const, target: request.id }
  const deadline = { ...newField(), kind: 'date' as const, title: 'Frist' }
  const status = { ...newField(), kind: 'status' as const, title: 'Status' }
  expect(fieldIssue(model.types, [field], { ...newField(), title: ' Absender ' })).toBe('duplicate')
  expect(valueIssue([], field)).toBe('required')
  expect(valueIssue([], deadline, '2025-02-29')).toBe('date')
  expect(valueIssue([], deadline, '2024-02-29')).toBeUndefined()
  expect(valueIssue([], status, 'done')).toBeUndefined()
  expect(valueIssue([], linked, entry.id)).toBe('reference')
  expect(valueIssue(model.entries, linked, entry.id)).toBeUndefined()
})
