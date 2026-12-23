// Ticket 55, erweitertes Kurzformat im Rahmen: Mit Spalten und Zieltabelle zeigt die Sicht nur Schlüssel und
// Beziehungen, die der Agent liefert. Eine Tabelle ohne Verweis bekommt keinen Fremdschlüssel; belegt sind die Namen
// der Zieltabelle, die Vorschau nennt die Zieltabelle.
import database from '@fixtures/agent-driven-interactions/quick/database.json'
import { describe, expect, it } from 'vitest'
import {
  columnStateWord,
  databaseLeafOf,
  databasePreviewOf,
  sampleDataset,
  schemaDataset
} from '@src/renderer/src/interactions/database-view'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import { interactions as en } from '@src/shared/i18n/en/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { databasePayloadOf } from '@src/shared/interactions/quick/database'
import { migrationSqlOf } from '@src/shared/interactions/quick/database-sql'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

const column = (name: string, type = 'INTEGER') => ({ name, type })
/** Drei Tabellen; nur `import_rows` verweist, `import_logs` steht für sich, Ziel ist die zweite. */
const three = {
  type: 'database',
  tables: [
    {
      id: 'rows',
      label: 'import_rows',
      columns: [
        { ...column('id'), primaryKey: true },
        { ...column('import_id'), references: { tableId: 'imports', column: 'key' } }
      ]
    },
    {
      id: 'imports',
      label: 'imports',
      columns: [{ ...column('key'), primaryKey: true }, column('created_at', 'TIMESTAMPTZ')]
    },
    { id: 'logs', label: 'import_logs', columns: [column('line', 'TEXT')] }
  ],
  targetTableId: 'imports',
  rows: 1240
}
type Content = Parameters<typeof quickFrameOf>[0]
const itemOf = (content: Content, values?: ComposeValues): FrameItem => {
  const frame = quickFrameOf(content)!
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
const leafOf = (content: Content) => databaseLeafOf(itemOf(content).compose!)!
const chosen = { column: 'source_name', type: 'TEXT', required: 'required' }

describe('Datenmodell mit Angaben des Agenten', () => {
  it('zeigt Spalten, Schlüssel und Beziehungen nur aus den Angaben, ohne erfundene Verweise', () => {
    const dataset = schemaDataset(leafOf(three), de.database)
    expect(dataset.columns.map((entry) => entry.label)).toEqual(['Tabelle', 'Spalten', 'Schlüssel', 'Beziehung'])
    expect(dataset.rows).toEqual([
      {
        rowId: 'rows',
        cells: [
          'import_rows',
          'id INTEGER, import_id INTEGER',
          'id · Primärschlüssel, import_id · Fremdschlüssel → imports.key',
          'n : 1 imports'
        ]
      },
      {
        rowId: 'imports',
        cells: ['imports', 'key INTEGER, created_at TIMESTAMPTZ', 'key · Primärschlüssel', '1 : n import_rows']
      },
      { rowId: 'logs', cells: ['import_logs', 'line TEXT', '', ''] }
    ])
    expect(schemaDataset(leafOf(three), en.database).rows[0]?.cells[2]).toBe(
      'id · primary key, import_id · foreign key → imports.key'
    )
  })

  it('zeigt das erweiterte Beispiel wie den Entwurf in der Prüfansicht', () => {
    expect(schemaDataset(leafOf(database.declared.content), de.database).rows.map((row) => row.cells)).toEqual([
      ['imports', 'id INTEGER, created_at TIMESTAMPTZ', 'id · Primärschlüssel', '1 : n import_rows'],
      [
        'import_rows',
        'id INTEGER, import_id INTEGER',
        'id · Primärschlüssel, import_id · Fremdschlüssel → imports.id',
        'n : 1 imports'
      ]
    ])
  })

  it('zeigt eine Tabelle ohne Spalten ohne Schlüssel, sobald eine Zieltabelle genannt ist', () => {
    const rows = schemaDataset(leafOf({ ...database.example.content, targetTableId: 'rows' }), de.database).rows
    expect(rows.map((row) => row.cells)).toEqual([
      ['imports', '', '', ''],
      ['import_rows', '', '', '']
    ])
  })

  it.each([
    ['id', 'Frei'],
    ['created_at', 'Belegt'],
    ['key', 'Belegt'],
    ['line', 'Frei'],
    ['Key', 'Ungültig']
  ])('nennt den Zustand des Namens %j in der Zieltabelle', (name, word) => {
    expect(columnStateWord(leafOf(three), name, de.database)).toBe(word)
  })

  it('nennt die Zieltabelle in Vorschau und SQL und nimmt ihren Primärschlüssel in die Beispieldaten', () => {
    const item = itemOf(three, chosen)
    expect(databasePreviewOf(item, de)).toBe(
      "Tabelle: imports · Spalte: source_name · Datentyp: TEXT · Pflicht: Pflichtfeld · Füllwert: ''"
    )
    const proposal = databasePayloadOf(item.compose!, chosen)!
    expect(proposal.tableId).toBe('imports')
    expect(migrationSqlOf('imports', proposal)).toContain('ALTER TABLE "imports" ADD COLUMN "source_name" TEXT;')
    const sample = sampleDataset(proposal, leafOf(three), de.database)
    expect(sample.columns.map((entry) => entry.label)).toEqual(['key', 'source_name'])
  })

  it('erfindet ohne Primärschlüssel der Zieltabelle keine Schlüsselspalte in den Beispieldaten', () => {
    const content = { ...three, targetTableId: 'logs' }
    const proposal = databasePayloadOf(itemOf(content).compose!, chosen)!
    const sample = sampleDataset(proposal, leafOf(content), de.database)
    expect(sample.columns.map((entry) => entry.label)).toEqual(['source_name'])
    expect(sample.rows[0]).toEqual({ rowId: '1', cells: ["''"] })
  })
})
