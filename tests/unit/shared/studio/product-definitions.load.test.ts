/**
 * Das Produktmodell kommt aus dem Projektordner und ist damit fremd (architecture, ECS-5): Seine Prüfung wächst
 * linear mit der Datei. Die Grenze ist großzügig, damit ein ausgelasteter Rechner sie hält; mit der früheren
 * Suche je Zeile über alle Zeilen dauerte jeder Fall ein Vielfaches davon.
 */
import { describe, expect, it } from 'vitest'
import { fieldIssue, nameIssue, readObjects, valueIssue, type ObjectModel } from '@src/shared/studio/ecs-objects'
import { readProductRevision } from '@src/shared/studio/product-definitions'

const uuid = (n: number) => '684f958e-3c33-4d4b-b599-' + n.toString(16).padStart(12, '0')
const list = <T>(length: number, make: (i: number) => T) => Array.from({ length }, (_, i) => make(i))
const row = (kind: 'type' | 'entry', value: { id: string }) => ({ id: value.id, kind, value, version: 1 })
const field = (n: number, more = {}) => ({
  id: uuid(n),
  title: 'Feld ' + n,
  kind: 'text',
  required: false,
  target: '',
  ...more
})
const type = (n: number, fields: unknown[] = []) => ({ id: uuid(n), title: 'Typ ' + n, fields })
const entry = (n: number, of: number, values = {}) => ({
  id: uuid(n),
  title: 'Eintrag',
  type: uuid(of),
  revision: 1,
  values
})
/** Ein Textfeld mit Ziel ist ungültig und sperrt seinen Typ samt Einträgen. So bleibt das lesbare Modell klein. */
const broken = (n: number) => field(n, { target: uuid(1) })

const size = 12_000
const first = 100_000
const cases: [string, unknown[]][] = [
  ['viele Typen', list(size, (i) => row('type', type(first + i, [broken(2 * first + i)])))],
  ['viele Felder', [row('type', type(1, [...list(size, (i) => field(first + i)), broken(2)]))]],
  [
    // Doppelt so viele Zeilen wie sonst: Mit `size` lag die frühere Suche hier nur knapp über der Grenze (ECS-N3).
    'viele Verweise',
    [
      row('type', type(1, [broken(2)])),
      row('type', type(3, [field(4, { kind: 'reference', target: uuid(1) })])),
      ...list(2 * size, (i) => row('entry', entry(first + i, 3, { [uuid(4)]: uuid(5) }))),
      row('entry', entry(5, 1))
    ]
  ],
  [
    'viele leere Objekte eines breiten Typs',
    [
      row('type', type(1, [...list(size / 2, (i) => field(first + i)), broken(2)])),
      ...list(size / 2, (i) => row('entry', entry(2 * first + i, 1)))
    ]
  ]
]

describe('Produktmodell unter Last', () => {
  it.each(cases)(
    '%s: gelesen in linearer Zeit',
    (_name, definitions) => {
      const document = JSON.stringify({ format: 2, definitions: [...definitions, row('type', type(9))] })
      const start = performance.now()
      const read = readProductRevision(document)
      const elapsed = performance.now() - start
      expect(read?.model.objects).toContain(uuid(9))
      expect(elapsed).toBeLessThan(2000)
    },
    60_000
  )
})

/** Wiederholbarer Zufall, damit ein roter Lauf sich nachstellen lässt. */
function random(seed: number) {
  let state = seed
  return (below: number) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0
    return (state >>> 8) % below
  }
}

const titles = ['A', ' a ', 'B', 'b', 'Ä', 'ä\t', 'C', 'D', 'E', 'F', 'G', 'H']
function model(pick: (below: number) => number): ObjectModel {
  const title = () => titles[pick(titles.length)]!
  const types = list(1 + pick(3), (i) => ({
    id: uuid(pick(12) ? i : 0),
    title: title(),
    fields: list(pick(3), (j) => ({
      id: uuid(pick(12) ? 10 + 5 * i + j : 10),
      title: title(),
      kind: pick(2) ? ('reference' as const) : ('number' as const),
      required: !pick(3),
      target: ''
    })).map((item) => ({ ...item, target: item.kind === 'reference' || !pick(12) ? uuid(pick(4)) : '' }))
  }))
  const entries = list(pick(4), (i) => {
    const { id, fields } = types[pick(types.length)]!
    const values = fields.filter(() => pick(4)).map((f) => [f.id, f.kind === 'number' ? '7' : uuid(50 + pick(4))])
    if (!pick(12)) values.push([uuid(99), ' '])
    return { id: uuid(50 + (pick(12) ? i : 0)), title: 'Eintrag', type: id, revision: 1, values }
  }).map((item) => ({ ...item, values: Object.fromEntries(item.values) as Record<string, string> }))
  return { types, entries }
}

/** Dieselbe Regel, je Zeile einzeln gefragt, wie das Studio sie an einer Zeile zeigt. */
function acceptable({ types, entries }: ObjectModel) {
  const ids = [...types, ...entries, ...types.flatMap((t) => t.fields)].map((item) => item.id)
  return (
    new Set(ids).size === ids.length &&
    types.every((t) => !nameIssue(types, t) && t.fields.every((f) => !fieldIssue(types, t.fields, f))) &&
    entries.every((e) => {
      const fields = types.find((t) => t.id === e.type)!.fields
      const known = Object.keys(e.values).every((key) => fields.some((f) => f.id === key))
      return known && fields.every((f) => !valueIssue(entries, f, e.values[f.id]))
    })
  )
}

it('nimmt ein Modell genau dann an, wenn die Prüfungen je Zeile nichts melden', () => {
  const pick = random(5)
  const trimmed = (item: ObjectModel): ObjectModel => ({
    entries: item.entries,
    types: item.types.map((t) => ({
      ...t,
      title: t.title.trim(),
      fields: t.fields.map((f) => ({ ...f, title: f.title.trim() }))
    }))
  })
  let accepted = 0
  for (const item of list(3000, () => model(pick))) {
    const expected = acceptable(item) ? trimmed(item) : undefined
    if (expected) accepted++
    expect(readObjects(JSON.stringify(item))).toEqual(expected)
  }
  // Beide Ausgänge kommen oft genug vor, sonst prüfte der Vergleich nichts.
  expect(accepted).toBeGreaterThan(200)
  expect(accepted).toBeLessThan(2800)
})
