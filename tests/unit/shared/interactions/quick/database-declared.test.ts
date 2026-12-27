// Ticket 55, erweitertes Kurzformat: Liefert der Agent Spalten, Schlüssel und Zieltabelle, gilt nur, was er liefert.
// Keine erfundenen Verweise, belegte Namen aus den Spalten der Zieltabelle, `tableId` der Antwort ist die Zieltabelle.
// Ohne die neuen Felder bleibt die feste Regel (database.test.ts).
import database from '@fixtures/agent-driven-interactions/quick/database.json'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { columnProblem, isDeclared, targetOf, takenColumns } from '@src/shared/interactions/quick/compose-database'
import { leafOf, valueFits } from '@src/shared/interactions/quick/compose-tree'
import { DATABASE_FIELDS, databasePayloadOf } from '@src/shared/interactions/quick/database'
import { quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { submitResponse } from '@src/shared/interactions/responses'
import { iid, ok, owner, T0 } from '../interactions.testutil'

const declared = database.declared.content
type Content = Parameters<typeof quickFrameOf>[0]
const read = (content: unknown) => readCreateRequest({ requestKey: 'k1', content })
const treeOf = (content: Content) => quickFrameOf(content)!.compose!
const leafFrom = (content: Content) => {
  const found = leafOf(treeOf(content), DATABASE_FIELDS.column)
  if (found?.kind !== 'database') throw new Error('kein Blatt database')
  return found
}
const chosen = { column: 'source_name', type: 'TEXT', required: 'required' }
const answer = (payload: unknown) => ({ eventId: 'e1', version: 1, kind: 'answer', payload })
const column = (name: string, type = 'INTEGER') => ({ name, type })

/** Drei Tabellen; nur `rows` verweist, `logs` steht für sich, die Zieltabelle ist die zweite. */
const three = {
  type: 'database',
  tables: [
    {
      id: 'rows',
      label: 'import_rows',
      columns: [{ ...column('import_id'), references: { tableId: 'imports', column: 'key' } }]
    },
    {
      id: 'imports',
      label: 'imports',
      columns: [{ ...column('key'), primaryKey: true }, column('created_at', 'TIMESTAMPTZ')]
    },
    { id: 'logs', label: 'import_logs', columns: [column('line', 'TEXT')] }
  ],
  targetTableId: 'imports',
  rows: 12
}

describe('database mit Spalten und Zieltabelle', () => {
  it('liest das erweiterte Beispiel aus quick.mjs und lässt den Inhalt, wie der Agent ihn schickte', () => {
    const interaction = openInteraction(iid('i55'), owner, ok(readCreateRequest(database.declared)))
    expect(interaction).toMatchObject({ level: 'quick', purpose: 'decision', mode: 'blocking' })
    expect(interaction.content).toEqual(declared)
    expect(leafFrom(declared)).toMatchObject({ tables: declared.tables, targetTableId: 'imports', rows: 1240 })
  })

  it('schaltet nur mit einem der neuen Felder von der festen Regel um', () => {
    expect(isDeclared(leafFrom(database.example.content))).toBe(false)
    expect(isDeclared(leafFrom(declared))).toBe(true)
    expect(isDeclared(leafFrom({ ...database.example.content, targetTableId: 'rows' }))).toBe(true)
  })

  it('nimmt die belegten Namen aus den Spalten der Zieltabelle, nicht den festen Schlüssel id', () => {
    const leaf = leafFrom(three)
    expect(targetOf(leaf)?.id).toBe('imports')
    expect(takenColumns(leaf)).toEqual(['key', 'created_at'])
    expect(columnProblem(leaf, 'id')).toBeUndefined()
    expect(columnProblem(leaf, 'created_at')).toBe('unique_ids')
    expect(columnProblem(leaf, 'Key')).toBe('pattern')
    expect(valueFits(leaf, 'created_at')).toBe(false)
    expect(valueFits(leaf, 'id')).toBe(true)
  })

  it('belegt ohne Spalten der Zieltabelle keinen Namen', () => {
    const leaf = leafFrom({ ...database.example.content, targetTableId: 'rows' })
    expect(takenColumns(leaf)).toEqual([])
    expect(columnProblem(leaf, 'id')).toBeUndefined()
  })

  it('schlägt die Spalte in der Zieltabelle vor, auch wenn sie nicht die erste ist', () => {
    const tree = treeOf(three)
    expect(databasePayloadOf(tree, chosen)).toEqual({
      tableId: 'imports',
      column: 'source_name',
      type: 'TEXT',
      required: true,
      fill: ''
    })
    expect(databasePayloadOf(tree, { ...chosen, column: 'created_at' })).toBeUndefined()
  })

  it('prüft im Host gegen die Zieltabelle und deren Spalten', () => {
    const open = () => openInteraction(iid('i55'), owner, ok(read(three)))
    const proposal = { tableId: 'imports', column: 'id', type: 'INTEGER', required: false, fill: null }
    expect(submitResponse(open(), answer(proposal), T0)).toMatchObject({ event: { payload: proposal } })
    expect(submitResponse(open(), answer({ ...proposal, tableId: 'rows' }), T0)).toEqual({
      reason: 'invalid_input',
      path: '/payload/tableId',
      rule: 'known_option'
    })
    expect(submitResponse(open(), answer({ ...proposal, column: 'key' }), T0)).toEqual({
      reason: 'invalid_input',
      path: '/payload/column',
      rule: 'unique_ids'
    })
    expect(quickSentValuesOf(three, proposal)).toEqual({ column: 'id', type: 'INTEGER', required: 'optional' })
  })

  it('hält die Grenzen: höchstens 50 Spalten je Tabelle, Typ bis 63 Zeichen', () => {
    const many = (count: number) => Array.from({ length: count }, (_, index) => column(`c${index}`))
    const withColumns = (columns: unknown) => ({
      ...database.example.content,
      tables: [{ id: 'imports', label: 'imports', columns }, database.example.content.tables[1]]
    })
    expect(ok(read(withColumns(many(50)))).content).toBeDefined()
    expect(read(withColumns(many(51)))).toMatchObject({ path: '/content/tables/0/columns', rule: 'too_many' })
    expect(ok(read(withColumns([column('a', 'x'.repeat(63))]))).content).toBeDefined()
    expect(read(withColumns([column('a', 'x'.repeat(64))]))).toMatchObject({
      path: '/content/tables/0/columns/0/type',
      rule: 'too_long'
    })
  })

  it('erlaubt einen Verweis auf die eigene Tabelle', () => {
    const self = {
      ...database.example.content,
      tables: [
        {
          id: 'imports',
          label: 'imports',
          columns: [
            { ...column('id'), primaryKey: true },
            { ...column('parent_id'), references: { tableId: 'imports', column: 'id' } }
          ]
        },
        database.example.content.tables[1]
      ]
    }
    expect(ok(read(self)).content).toEqual(self)
  })
})
