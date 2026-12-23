// Ticket 55: Datenmodell und Migrationsvorschlag. Der Agent nennt Tabellen und die Zahl bestehender Zeilen; der Nutzer
// schlägt eine neue Spalte in der ersten Tabelle vor. Die Antwort ist nur der strukturierte Vorschlag
// {tableId, column, type, required, fill}: kein SQL, keine Verbindung zu einer Datenbank.
import database from '@fixtures/agent-driven-interactions/quick/database.json'
import { describe, expect, it } from 'vitest'
import { readDoc } from '@src/shared/interactions/docs'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { columnProblem, COLUMN_FILLS, PRIMARY_KEY } from '@src/shared/interactions/quick/compose-database'
import { draftFits, leafOf, valueFits } from '@src/shared/interactions/quick/compose-tree'
import { DATABASE_FIELDS, databasePayloadOf } from '@src/shared/interactions/quick/database'
import { migrationSqlOf } from '@src/shared/interactions/quick/database-sql'
import { quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { blockPayloadOf } from '@src/shared/interactions/quick/tree-payload'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i55'), owner, ok(readCreateRequest(database.example)))
const tree = () => quickFrameOf(database.example.content)!.compose!
const leaf = () => {
  const found = leafOf(tree(), DATABASE_FIELDS.column)
  if (found?.kind !== 'database') throw new Error('kein Blatt database')
  return found
}
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })
const chosen = { column: 'source_name', type: 'TEXT', required: 'required' }
const tables = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `t${index}`, label: `t${index}` }))
const read = (body: unknown) => readCreateRequest({ requestKey: 'k1', content: body })

describe('database: Form und Fachregeln', () => {
  it('liest das Beispiel aus quick.mjs als Kurztyp ohne Titel, Zweck decision und blockierend', () => {
    expect(open()).toMatchObject({ level: 'quick', purpose: 'decision', mode: 'blocking' })
    expect(open().title).toBeUndefined()
  })

  it.each(database.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(read(row.content)).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it('hält die Grenzen aus quick.mjs: 2 bis 50 Tabellen, Namen bis 2000 Zeichen, ganze Zeilenzahl ab 0', () => {
    const content = (list: unknown, rows: unknown = 0) => ({ type: 'database', tables: list, rows })
    expect(ok(read(content(tables(50), Number.MAX_SAFE_INTEGER))).content).toMatchObject({ type: 'database' })
    expect(ok(read(content([{ id: 'a', label: 'x'.repeat(2_000) }, ...tables(1)]))).content).toBeDefined()
    expect(read(content(tables(51)))).toMatchObject({ path: '/content/tables', rule: 'too_many' })
    expect(read(content([{ id: 'a', label: 'x'.repeat(2_001) }, ...tables(1)]))).toMatchObject({
      path: '/content/tables/0/label',
      rule: 'too_long'
    })
    expect(read(content(tables(2), 1.5))).toMatchObject({ path: '/content/rows' })
    expect(read(content(tables(2), Number.MAX_SAFE_INTEGER + 1))).toMatchObject({ path: '/content/rows' })
  })

  it('nimmt kein eigenes Nutzschema an und das Blatt nicht in einem freien Compose-Baum', () => {
    expect(quickTypeOf('database')?.fitsSchema?.(database.example.content, { type: 'object' })).toBe(false)
    const content = { type: 'compose', children: [leaf(), { kind: 'slider', id: 's', label: 'S', min: 0, max: 5 }] }
    expect(read(content)).toEqual({ reason: 'invalid_input', path: '/content/children/0/kind', rule: 'allowed_value' })
  })

  it('zeigt im Rahmen Spalte, Datentyp und Pflicht ohne Vorauswahl', () => {
    expect(tree().map((node) => node.id)).toEqual(['column', 'type', 'required'])
    expect(databasePayloadOf(tree(), {})).toBeUndefined()
    expect(leaf()).toMatchObject({ tables: database.example.content.tables, rows: 1240 })
  })
})

describe('database: Spaltenname', () => {
  it.each([
    ['source_name', undefined],
    ['a', undefined],
    ['x'.repeat(63), undefined],
    ['x'.repeat(64), 'pattern'],
    ['Source', 'pattern'],
    ['1st', 'pattern'],
    ['_name', 'pattern'],
    ['source-name', 'pattern'],
    ['source name', 'pattern'],
    ['', 'pattern'],
    [PRIMARY_KEY, 'unique_ids']
  ])('%s: %s', (name, problem) => {
    expect(columnProblem(leaf(), name)).toBe(problem)
    expect(valueFits(leaf(), name)).toBe(problem === undefined)
  })

  it('nimmt einen halb getippten oder ungültigen Namen als Entwurf an, sperrt aber die Übernahme', () => {
    for (const name of ['1st', 'id', 'Source', ''])
      expect([draftFits(leaf(), name), databasePayloadOf(tree(), { ...chosen, column: name })]).toEqual([
        true,
        undefined
      ])
    expect(draftFits(leaf(), 'zwei\nZeilen')).toBe(false)
    expect(draftFits(leaf(), 7)).toBe(false)
  })
})

describe('database: Vorschlag und Antwort', () => {
  it('erzeugt für TEXT und INTEGER unterschiedliche Vorschläge mit dem vorgesehenen Füllwert', () => {
    const text = databasePayloadOf(tree(), chosen)
    const integer = databasePayloadOf(tree(), { ...chosen, type: 'INTEGER' })
    expect(text).toEqual({ tableId: 'imports', column: 'source_name', type: 'TEXT', required: true, fill: '' })
    expect(integer).toEqual({ tableId: 'imports', column: 'source_name', type: 'INTEGER', required: true, fill: 0 })
    expect(COLUMN_FILLS).toEqual({ TEXT: '', INTEGER: 0 })
  })

  it('wechselt von Pflicht zu optional ohne Füllwert und zurück', () => {
    const optional = databasePayloadOf(tree(), { ...chosen, required: 'optional' })
    expect(optional).toEqual({ tableId: 'imports', column: 'source_name', type: 'TEXT', required: false, fill: null })
    expect(databasePayloadOf(tree(), { ...chosen, type: 'INTEGER', required: 'optional' })).toMatchObject({
      required: false,
      fill: null
    })
    expect(databasePayloadOf(tree(), chosen)).toMatchObject({ required: true, fill: '' })
  })

  it('sperrt den Versand ohne Datentyp oder ohne Pflichtangabe und lehnt fremde Werte ab', () => {
    expect(databasePayloadOf(tree(), { column: 'source_name', type: 'TEXT' })).toBeUndefined()
    expect(databasePayloadOf(tree(), { column: 'source_name', required: 'required' })).toBeUndefined()
    expect(databasePayloadOf(tree(), { ...chosen, type: 'JSONB' })).toBeUndefined()
    expect(databasePayloadOf(tree(), { ...chosen, sql: 'DROP TABLE imports' })).toBeUndefined()
  })

  it('gibt Vorschau und Host dieselbe Antwort, ohne SQL darin', () => {
    expect(databasePayloadOf(tree(), chosen)).toEqual(database.answer)
    expect(blockPayloadOf('database', tree(), chosen)).toEqual(database.answer)
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: chosen } }))
    expect(sent.submission).toMatchObject({ kind: 'answer', payload: database.answer })
    expect(Object.keys(database.answer).sort()).toEqual(['column', 'fill', 'required', 'tableId', 'type'])
  })

  it('liest eine gesendete Antwort als Werte je Blatt zurück', () => {
    expect(quickSentValuesOf(database.example.content, database.answer)).toEqual(chosen)
    const optional = { ...database.answer, type: 'INTEGER', required: false, fill: null }
    expect(quickSentValuesOf(database.example.content, optional)).toEqual({
      column: 'source_name',
      type: 'INTEGER',
      required: 'optional'
    })
  })

  it('lässt Inhalt und Tabellen nach der Antwort, wie der Agent sie schickte', () => {
    const interaction = open()
    expect(submitResponse(interaction, answer(database.answer), T0)).toMatchObject({
      event: { payload: database.answer }
    })
    expect(interaction.content).toEqual(database.example.content)
  })
})

describe('database: SQL-Vorschau für PostgreSQL', () => {
  it('zeigt für eine optionale Spalte nur ADD COLUMN, für eine Pflichtspalte Füllen und NOT NULL', () => {
    expect(migrationSqlOf('imports', { column: 'source_name', type: 'TEXT', required: false })).toBe(
      'ALTER TABLE "imports" ADD COLUMN "source_name" TEXT;'
    )
    expect(migrationSqlOf('imports', { column: 'source_name', type: 'TEXT', required: true })).toBe(
      [
        'ALTER TABLE "imports" ADD COLUMN "source_name" TEXT;',
        `UPDATE "imports" SET "source_name" = '' WHERE "source_name" IS NULL;`,
        'ALTER TABLE "imports" ALTER COLUMN "source_name" SET NOT NULL;'
      ].join('\n')
    )
    expect(migrationSqlOf('imports', { column: 'rows_seen', type: 'INTEGER', required: true })).toContain(
      'SET "rows_seen" = 0 WHERE'
    )
  })

  it('setzt einen Tabellennamen mit Anführungszeichen sicher als Bezeichner', () => {
    expect(migrationSqlOf('im"ports', { column: 'a', type: 'TEXT', required: false })).toBe(
      'ALTER TABLE "im""ports" ADD COLUMN "a" TEXT;'
    )
  })
})

describe('database: Prüfung im Host', () => {
  it('nimmt die Beispielantwort und eine optionale INTEGER-Spalte an', () => {
    expect(submitResponse(open(), answer(database.answer), T0)).toMatchObject({ event: { payload: database.answer } })
    const optional = { ...database.answer, type: 'INTEGER', required: false, fill: null }
    expect(submitResponse(open(), answer(optional), T0)).toMatchObject({ event: { payload: optional } })
  })

  it.each([
    ['fremde Tabelle', { ...database.answer, tableId: 'rows' }, '/payload/tableId', 'known_option'],
    ['ungültiger Name', { ...database.answer, column: 'Source' }, '/payload/column', 'pattern'],
    ['belegter Name', { ...database.answer, column: 'id' }, '/payload/column', 'unique_ids'],
    ['fremder Typ', { ...database.answer, type: 'JSONB' }, '/payload/type', 'allowed_value'],
    ['falscher Füllwert', { ...database.answer, fill: 'unbekannt' }, '/payload/fill', 'invalid_value'],
    ['Füllwert ohne Pflicht', { ...database.answer, required: false }, '/payload/fill', 'invalid_value'],
    ['Pflicht ohne Füllwert', { ...database.answer, fill: null }, '/payload/fill', 'invalid_value'],
    [
      'fehlender Füllwert',
      { tableId: 'imports', column: 'source_name', type: 'TEXT', required: true },
      '/payload/fill',
      'required'
    ],
    ['fremdes Feld', { ...database.answer, sql: 'DROP TABLE imports' }, '/payload/sql', 'unknown_field']
  ])('weist ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })
})

describe('database: get_docs', () => {
  it('liefert unter quick/database Schema, Antwortvertrag und die Fehlerfälle, die der Server wirklich meldet', () => {
    const doc = readDoc('quick/database')
    if (!('value' in doc)) throw new Error('kein Abschnitt quick/database')
    expect(doc.value).toMatchObject({
      returns: '{tableId,column,type:"TEXT"|"INTEGER",required,fill:""|0|null}',
      schema: { type: 'object', required: ['type', 'tables', 'rows'] }
    })
    const errors = doc.value['errors'] as { path: string; rule: string }[]
    const documented = errors.map((each) => `${each.path}:${each.rule}`)
    for (const row of database.invalid.filter((each) => each.rule !== 'unknown_field'))
      expect(documented).toContain(`${row.path.replace(/\/\d+\//g, '/<i>/')}:${row.rule}`)
    for (const payload of [
      { ...database.answer, tableId: 'rows' },
      { ...database.answer, column: 'Source' },
      { ...database.answer, column: 'id' },
      { ...database.answer, fill: null }
    ]) {
      const got = submitResponse(open(), answer(payload), T0)
      if (!('rule' in got)) throw new Error('keine Ablehnung')
      expect(errors).toContainEqual(expect.objectContaining({ path: got.path, rule: got.rule }))
    }
  })
})
