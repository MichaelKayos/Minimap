// Ticket 55: Was der Rahmen am Datenmodell ableitet. Beziehung und beide Schlüssel als Text, der Zustand eines
// getippten Namens als Wort, Beispieldaten und Füllwert aus derselben Antwort wie der Host; der Wechsel von Pflicht zu
// optional nimmt den Füllwert zurück.
import database from '@fixtures/agent-driven-interactions/quick/database.json'
import { describe, expect, it } from 'vitest'
import { hasDraft } from '@src/renderer/src/interactions/compose-view'
import {
  columnStateWord,
  databaseLeafOf,
  fillWord,
  nullabilityOptions,
  sampleDataset,
  schemaDataset,
  typeOptions
} from '@src/renderer/src/interactions/database-view'
import { previewOf, technicalOf } from '@src/renderer/src/interactions/frame-words'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import { interactions as en } from '@src/shared/i18n/en/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { databasePayloadOf } from '@src/shared/interactions/quick/database'
import { quickAnswerOf, quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

const itemOf = (values?: ComposeValues): FrameItem => {
  const frame = quickFrameOf(database.example.content)!
  return {
    interactionId: 'i55',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'database',
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}
const leaf = databaseLeafOf(itemOf().compose!)!
const chosen = { column: 'source_name', type: 'TEXT', required: 'required' }
const proposalOf = (values: ComposeValues) => databasePayloadOf(itemOf().compose!, values)!

describe('Datenmodell im Rahmen', () => {
  it('nennt Beziehung und beide Schlüssel als Text, in beiden Sprachen', () => {
    const dataset = schemaDataset(leaf, de.database)
    expect(dataset.columns.map((column) => column.label)).toEqual(['Tabelle', 'Schlüssel', 'Beziehung'])
    expect(dataset.rows).toEqual([
      { rowId: 'imports', cells: ['imports', 'id · Primärschlüssel', '1 : n import_rows'] },
      {
        rowId: 'rows',
        cells: ['import_rows', 'id · Primärschlüssel, Fremdschlüssel → imports.id', 'n : 1 imports']
      }
    ])
    expect(schemaDataset(leaf, en.database).rows[1]?.cells[1]).toBe('id · primary key, Foreign key → imports.id')
    expect(dataset.sources).toEqual([])
  })

  it('verbindet bei mehr Tabellen jede weitere mit der ersten', () => {
    const tables = [...leaf.tables, { id: 'logs', label: 'import_logs' }]
    const rows = schemaDataset({ ...leaf, tables }, de.database).rows
    expect(rows[0]?.cells[2]).toBe('1 : n import_rows, 1 : n import_logs')
    expect(rows[2]?.cells).toEqual([
      'import_logs',
      'id · Primärschlüssel, Fremdschlüssel → imports.id',
      'n : 1 imports'
    ])
  })

  it.each([
    ['', undefined],
    ['source_name', 'Frei'],
    ['id', 'Belegt'],
    ['Source', 'Ungültig'],
    ['1st', 'Ungültig']
  ])('nennt den Zustand des Namens %j als Wort', (name, word) => {
    expect(columnStateWord(leaf, name, de.database)).toBe(word)
  })

  it('bietet TEXT und INTEGER sowie Pflicht und optional an, ohne Empfehlung', () => {
    expect(typeOptions()).toEqual([
      { id: 'TEXT', label: 'TEXT' },
      { id: 'INTEGER', label: 'INTEGER' }
    ])
    expect(nullabilityOptions(en.database)).toEqual([
      { id: 'required', label: 'Required' },
      { id: 'optional', label: 'Optional' }
    ])
  })

  it('zeigt Beispieldaten mit dem Füllwert des Typs und ohne Pflicht NULL', () => {
    expect(sampleDataset(proposalOf(chosen), leaf, de.database).rows).toEqual([
      { rowId: '1', cells: [1, "''"] },
      { rowId: '2', cells: [2, "''"] },
      { rowId: '3', cells: [3, "''"] }
    ])
    expect(sampleDataset(proposalOf({ ...chosen, type: 'INTEGER' }), { ...leaf, rows: 2 }, de.database).rows).toEqual([
      { rowId: '1', cells: [1, '0'] },
      { rowId: '2', cells: [2, '0'] }
    ])
    const optional = proposalOf({ ...chosen, required: 'optional' })
    expect(fillWord(optional.fill)).toBe('NULL')
    expect(sampleDataset(optional, { ...leaf, rows: 0 }, de.database).rows).toEqual([])
    expect(sampleDataset(optional, { ...leaf, rows: 5 }, de.database).columns.map((column) => column.label)).toEqual([
      'id',
      'source_name'
    ])
  })

  it('sendet erst mit gültigem Namen, Typ und Pflicht; ein belegter Name sperrt', () => {
    expect(hasDraft(itemOf())).toBe(false)
    expect(hasDraft(itemOf({ ...chosen, column: 'id' }))).toBe(false)
    expect(technicalOf(itemOf({ ...chosen, column: 'id' }))).toBeUndefined()
    expect(previewOf(itemOf({ column: 'id' }), de).text).toBe(
      'Tabelle: imports · Spalte: id · Datentyp: Nicht gesetzt · Pflicht: Nicht gesetzt'
    )
    expect(hasDraft(itemOf(chosen))).toBe(true)
  })

  it('Vorschau, technische Daten und Antwort des Hosts tragen denselben Vorschlag', () => {
    const item = itemOf(chosen)
    expect(previewOf(item, de)).toEqual({
      test: 'draft',
      text: "Tabelle: imports · Spalte: source_name · Datentyp: TEXT · Pflicht: Pflichtfeld · Füllwert: ''"
    })
    const technical = JSON.parse(technicalOf(item)!)
    expect(technical).toEqual({ kind: 'answer', version: 1, payload: database.answer })
    expect(technical.payload).toEqual(quickAnswerOf(database.example.content, { values: chosen }))
  })

  it('nimmt nach dem Wechsel von Pflicht zu optional den Füllwert zurück', () => {
    const item = itemOf({ ...chosen, type: 'INTEGER', required: 'optional' })
    expect(previewOf(item, en).text).toBe(
      'Table: imports · Column: source_name · Data type: INTEGER · Required: Optional · Fill value: NULL'
    )
    expect(JSON.parse(technicalOf(item)!).payload).toMatchObject({ required: false, fill: null })
  })

  it('zeigt die gesendete Antwort mit denselben Wörtern', () => {
    const values = quickSentValuesOf(database.example.content, database.answer)!
    const sent = { ...itemOf(), sent: { kind: 'answer', values, delivery: 'stored' } } satisfies FrameItem
    expect(previewOf({ ...sent, state: 'answered' }, de).text).toBe(
      "Tabelle: imports · Spalte: source_name · Datentyp: TEXT · Pflicht: Pflichtfeld · Füllwert: '' · Gespeichert"
    )
  })
})
