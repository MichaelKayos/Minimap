import { expect, it } from 'vitest'
import { readProductRevision, encodeProductRevision } from '@src/shared/studio/product-definitions'
import { emptyModel } from '@src/shared/studio/product-model'
import { example, readGroup } from '@src/shared/studio/ecs-graph'

const id = (n: number) => '684f958e-3c33-4d4b-b599-8673a415222' + n
const type = { id: id(1), title: 'Person', fields: [] }
const linked = {
  id: id(2),
  title: 'Aufgabe',
  fields: [{ id: id(3), kind: 'reference', title: 'Kontakt', required: true, target: id(1) }]
}
const person = { id: id(4), title: 'Ada', type: id(1), revision: 1, values: {} }
const task = { id: id(5), title: 'Bericht', type: id(2), revision: 1, values: { [id(3)]: id(4) } }
const group = (name: string) => JSON.stringify({ ...example(true), name })
const legacy = {
  ...emptyModel(),
  idea: 'Kontakt',
  objects: JSON.stringify({ types: [type, linked], entries: [task, person] }),
  groups: [group('A'), group('B'), group('A')]
}
const row = (kind: string, value: { id: string }) => ({ id: value.id, kind, value, version: 1 })
const foreign = { kind: 'weather', version: 7, id: 'future', value: { nested: [1, null, '  test  '], script: 'no' } }

it('erhält Reihenfolge, UUIDs und Referenzen beim Umstieg und zählt identische Gruppen getrennt', () => {
  const old = readProductRevision(JSON.stringify(legacy))
  expect(old?.model).toEqual(legacy)
  const current = readProductRevision(encodeProductRevision(legacy, 2, old))
  expect(JSON.parse(current!.model.objects)).toEqual(JSON.parse(legacy.objects))
  expect(current?.model.groups.map(readGroup)).toEqual(legacy.groups.map(readGroup))
  expect(current?.byId.get(id(5))).toMatchObject({ kind: 'entry', value: task })
  const changed = { ...legacy, groups: [group('B'), group('A'), group('C')] }
  const next = readProductRevision(encodeProductRevision(changed, 3, current))
  const rows = [...next!.byId.values()].filter((r) => r.kind === 'group')
  expect(rows.map((r) => r.id)).toEqual(['group:1:1', 'group:1:0', 'group:1:2'])
  expect(rows.map((r) => r.value.name)).toEqual(['B', 'A', 'C'])
})

it('erhält eine fremde Komponente und blendet nur die beschädigte Kette aus', () => {
  const independent = { id: id(7), title: 'Ort', fields: [] }
  const definitions = [
    row('type', type),
    foreign,
    { ...row('entry', person), value: { ...person, revision: 0 } },
    row('entry', task),
    row('type', linked),
    row('type', independent)
  ]
  const old = readProductRevision(JSON.stringify({ format: 2, definitions }))!
  expect(old.byId.has('future')).toBe(false)
  expect(old.byId.has(person.id)).toBe(false)
  expect(old.byId.has(task.id)).toBe(false)
  expect(old.byId.has(independent.id)).toBe(true)
  const next = readProductRevision(encodeProductRevision({ ...old.model, idea: 'Neu' }, 3, old))!
  expect([...next.retained.values()]).toContainEqual(foreign)
  expect(next.model.idea).toBe('Neu')
  expect(next.retained.size).toBe(3)
})

it('sperrt einen fremden Feldtyp und seine Nutzer, lässt die Kopie nutzbar und behält beschädigte Altgruppen', () => {
  const wrong = { ...type, fields: [{ id: id(9), title: 'Ort', kind: 'future' }] }
  const copy = { major: 1, base: 30, gap: 32 }
  const definitions = [
    row('type', wrong),
    row('type', linked),
    { id: 'local:assignTarget', kind: 'copy', version: 1, value: copy }
  ]
  const next = readProductRevision(JSON.stringify({ format: 2, definitions }))!
  expect(next.retained.size).toBe(2)
  expect(next.model.copy).toEqual(copy)
  expect(next.model.objects).toBe('')
  const old = readProductRevision(JSON.stringify({ ...legacy, groups: ['?', group('B')] }))!
  expect(old.model.groups).toEqual([group('B')])
  const saved = readProductRevision(encodeProductRevision(old.model, 2, old))!
  expect([...saved.retained.values()]).toEqual([{ id: 'group:1:0', kind: 'group', version: 1, value: '?' }])
})

it('verwirft mehrdeutige Adressen und ungültige neue Daten', () => {
  for (const definitions of [[foreign, foreign], [{}]]) {
    expect(readProductRevision(JSON.stringify({ format: 2, definitions }))).toBeUndefined()
  }
  expect(readProductRevision('broken')).toBeUndefined()
  expect(encodeProductRevision({ ...legacy, groups: ['?'] }, 2)).toBeUndefined()
})

it('übernimmt einen unbekannten Feldtyp im Altbestand, ohne unabhängige Arten zu verlieren', () => {
  const foreignType = { ...type, fields: [{ id: id(8), kind: 'not-supported', options: { later: true } }] }
  const independent = { id: id(7), title: 'Ort', fields: [] }
  const objects = JSON.stringify({ types: [foreignType, linked, independent], entries: [task, person] })
  const old = readProductRevision(JSON.stringify({ ...legacy, objects }))!
  expect(JSON.parse(old.model.objects)).toEqual({ types: [independent], entries: [] })
  const next = readProductRevision(encodeProductRevision({ ...old.model, idea: 'Neu' }, 2, old))!
  expect([...next.retained.values()]).toContainEqual(row('type', foreignType))
  expect(next.retained.size).toBe(4)
  expect(next.model.idea).toBe('Neu')
})

it('erhält eine zukünftige Idee und lehnt ihre Überschreibung ab', () => {
  const idea = { id: 'idea', version: 2, kind: 'idea', value: { future: true } }
  const old = readProductRevision(JSON.stringify({ format: 2, definitions: [idea] }))!
  const changed = { ...old.model, groups: [group('A')] }
  expect(readProductRevision(encodeProductRevision(changed, 2, old))?.retained.get(0)).toEqual(idea)
  expect(encodeProductRevision({ ...changed, idea: 'Andere' }, 2, old)).toBeUndefined()
})

it('isoliert kollidierende Feldkennungen und erhält unabhängige Definitionen', () => {
  const field = { id: id(6), title: 'Titel', kind: 'text', required: false, target: '' }
  const broken = { ...type, fields: [field, { ...field, title: 'Beschreibung' }] }
  const good = { id: id(7), title: 'Ort', fields: [] }
  const definitions = [row('type', broken), row('type', good), row('type', linked), row('entry', person)]
  const view = readProductRevision(JSON.stringify({ format: 2, definitions }))!
  expect([...view.byId.keys()]).toEqual([good.id])
  expect(view.retained.size).toBe(3)
  expect(readProductRevision(encodeProductRevision({ ...view.model, idea: 'Änderung' }, 2, view))?.retained.size).toBe(
    3
  )
})
it('behält beim Ändern der ersten von zwei identischen Gruppen beide Kennungen', () => {
  const view = readProductRevision(encodeProductRevision({ ...emptyModel(), groups: [group('A'), group('A')] }, 1))!
  expect(view.model.groupIds).toEqual(['group:1:0', 'group:1:1'])
  const next = readProductRevision(
    encodeProductRevision({ ...view.model, groups: [group('B'), group('A'), group('A')] }, 2, view)
  )
  expect(next?.model.groupIds).toEqual(['group:1:0', 'group:1:1', 'group:2:2'])
  expect(encodeProductRevision({ ...view.model, groupIds: ['group:foreign'] }, 2, view)).toBeUndefined()
})

it('behält den Vergleichsstand über Speichern und Wiederöffnen unabhängig vom Layout', () => {
  const sourceBaseline = { code: 'v1', test: 'v2', docs: null }
  const before = readProductRevision(encodeProductRevision({ ...emptyModel(), sourceBaseline }, 1))
  expect(before?.model.sourceBaseline).toEqual(sourceBaseline)
  const after = readProductRevision(encodeProductRevision({ ...before!.model, groups: [group('A')] }, 2, before))
  expect(after?.byId.get('local:markingSources')).toMatchObject({ version: 1, value: sourceBaseline })
  expect(
    readProductRevision(
      JSON.stringify({
        format: 2,
        definitions: [{ id: 'local:markingSources', kind: 'baseline', version: 2, value: sourceBaseline }]
      })
    )?.model.sourceBaseline
  ).toBeUndefined()
})
