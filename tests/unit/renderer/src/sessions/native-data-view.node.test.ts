import data from '@fixtures/native-agent-sessions/data-pilot.json'
import { parse } from 'valibot'
import { describe, expect, it } from 'vitest'
import { nativeBlock } from '@src/shared/sessions/native-blocks'
import {
  assignment,
  assignmentState,
  chartBars,
  columnTitle,
  csvName,
  dataCsv,
  evidenceQuote,
  shownRows,
  type DataBlock
} from '@src/renderer/src/sessions/native-data-view'
import { nativeBlocks } from '@src/shared/i18n/de/native-blocks'

const read = (raw: unknown) => {
  const block = parse(nativeBlock, raw)
  if (block.type !== 'data') throw new Error('kein Datenblock')
  return block
}
const pilot = read(data.pilot)
const ids = (rows: readonly { rowId: string }[]) => rows.map((row) => row.rowId)

/** Ein größerer Datensatz mit fehlenden Werten, um Seiten und Sortierung zu prüfen. */
function large(count: number): DataBlock {
  const rows = Array.from({ length: count }, (_, index) => ({
    rowId: 'r' + index,
    cells: ['T' + index, index % 7 === 0 ? null : (index * 37) % 50]
  }))
  return read({ ...data.pilot, columns: data.pilot.columns.slice(0, 2), rows, chart: undefined })
}

describe('Datensicht: Reihenfolge und sichtbarer Umfang', () => {
  it('behält ohne Sortierung die Reihenfolge des Agenten', () => {
    expect(ids(shownRows(pilot, undefined, 20, 'de'))).toEqual(['r-1', 'r-2', 'r-3', 'r-4'])
  })

  it('sortiert Zahlen als Zahlen und Text nach Sprache', () => {
    const numbers = read({
      ...data.pilot,
      rows: [
        { rowId: 'a', cells: ['a', 8, null] },
        { rowId: 'b', cells: ['b', 18, null] },
        { rowId: 'c', cells: ['c', 3, null] }
      ]
    })
    expect(ids(shownRows(numbers, { column: 1, descending: false }, 20, 'de'))).toEqual(['c', 'a', 'b'])
    expect(ids(shownRows(numbers, { column: 1, descending: true }, 20, 'de'))).toEqual(['b', 'a', 'c'])
    expect(ids(shownRows(pilot, { column: 0, descending: false }, 20, 'de'))).toEqual(['r-2', 'r-4', 'r-1', 'r-3'])
  })

  it('stellt fehlende Werte in beiden Richtungen ans Ende', () => {
    for (const descending of [false, true]) {
      const rows = shownRows(pilot, { column: 2, descending }, 20, 'de')
      expect(rows.at(-1)?.rowId).toBe('r-4')
    }
  })

  it('zeigt nur die ersten Zeilen bis zur Grenze, nach der Sortierung', () => {
    const block = large(45)
    const rows = shownRows(block, { column: 1, descending: true }, 20, 'de')
    expect(rows).toHaveLength(20)
    expect(rows[0]?.cells[1]).toBe(49)
    expect(rows.every((row) => row.cells[1] !== null)).toBe(true)
  })
})

describe('Datensicht: Diagramm mit denselben Werten', () => {
  it('zeichnet je sichtbarer Zeile einen Balken mit Wert und Anteil am größten Wert', () => {
    const rows = shownRows(pilot, undefined, 20, 'de')
    expect(chartBars(pilot, rows)).toEqual([
      { rowId: 'r-1', label: 'Leere Felder', value: 8, share: 1 },
      { rowId: 'r-2', label: 'Datum', value: 5, share: 0.625 },
      { rowId: 'r-3', label: 'Tastatur', value: 3, share: 0.375 },
      { rowId: 'r-4', label: 'Export', value: 2, share: 0.25 }
    ])
  })

  it('gibt fehlenden und negativen Werten keinen Balken', () => {
    const block = read({
      ...data.pilot,
      rows: [
        { rowId: 'a', cells: ['a', -4, null] },
        { rowId: 'b', cells: ['b', null, null] },
        { rowId: 'c', cells: ['c', 0, null] }
      ]
    })
    expect(chartBars(block, block.rows).map((bar) => bar.share)).toEqual([0, 0, 0])
    expect(chartBars(block, block.rows)[1]?.value).toBeNull()
  })

  it('nennt die Einheit im Spaltentitel', () => {
    expect(columnTitle(pilot.columns[1]!)).toBe('Anzahl (Meldungen)')
    expect(columnTitle(pilot.columns[0]!)).toBe('Thema')
  })
})

describe('Datensicht: Export', () => {
  it('enthält genau die angezeigten Zeilen in angezeigter Reihenfolge, mit Einheit im Kopf', () => {
    const rows = shownRows(pilot, { column: 1, descending: false }, 3, 'de')
    expect(dataCsv(pilot, rows)).toBe(
      ['Thema,Anzahl (Meldungen),Aufgabe', 'Export,2,', 'Tastatur,3,Fokus prüfen', 'Datum,5,Format ergänzen'].join(
        '\r\n'
      )
    )
  })

  it('bildet den Dateinamen aus dem Titel ohne Pfadzeichen', () => {
    expect(csvName(pilot)).toBe('Rückmeldungen je Thema · Pilotwoche 1.csv')
    expect(csvName(read({ ...data.pilot, title: '../a/b:c' }))).toBe('..-a-b-c.csv')
  })

  it('entschärft Text, den eine Tabellenkalkulation als Formel läse, auch im Kopf', () => {
    const block = read({
      ...data.pilot,
      columns: [{ ...data.pilot.columns[0], label: '=Thema' }, ...data.pilot.columns.slice(1)],
      rows: [{ rowId: 'a', cells: ['=HYPERLINK("x")', -3, '@SUM(A1)'] }]
    })
    expect(dataCsv(block, block.rows).split('\r\n')[0]).toBe("'=Thema,Anzahl (Meldungen),Aufgabe")
    expect(dataCsv(block, block.rows).split('\r\n')[1]).toBe(`"'=HYPERLINK(""x"")",-3,'@SUM(A1)`)
  })
})

describe('Datensicht: Zuordnung zur Quelle', () => {
  it('ordnet eine Zeile mit bekannter Quelle und gleicher Revision zu', () => {
    expect(assignment(pilot, pilot.rows[0]!)).toEqual({
      state: 'assigned',
      source: { sourceId: 'pilot', label: 'pilot.csv', revision: 'c41a7e2' }
    })
  })

  it('lässt abweichende Revision, fehlenden Beleg und unbekannte Quelle ungeprüft', () => {
    expect(assignment(pilot, pilot.rows[2]!)).toMatchObject({ state: 'unchecked', reason: 'other-revision' })
    expect(assignment(pilot, pilot.rows[3]!)).toEqual({ state: 'unchecked', reason: 'missing-source' })
    const dangling = read(data.danglingSource)
    expect(assignment(dangling, dangling.rows[0]!)).toEqual({ state: 'unchecked', reason: 'missing-source' })
  })

  it('nennt je Zeile ein kurzes Statuswort', () => {
    expect(pilot.rows.map((row) => assignmentState(pilot, row, nativeBlocks.data))).toEqual([
      'Zugeordnet',
      'Zugeordnet',
      'Ungeprüft',
      'Ungeprüft'
    ])
  })

  it('lässt eine Zuordnung ohne Revision auf einer Seite ungeprüft', () => {
    const block = read({ ...data.pilot, sources: [{ sourceId: 'pilot', label: 'pilot.csv' }] })
    expect(assignment(block, block.rows[0]!)).toMatchObject({ state: 'unchecked', reason: 'unknown-revision' })
  })
})

describe('Datensicht: Bezug im Composer', () => {
  it('nennt Datensicht, Zeile mit Einheit, Quelle, Revision, Stelle und Auszug', () => {
    expect(evidenceQuote(pilot, pilot.rows[0]!, nativeBlocks.data, 'de')).toBe(
      [
        'Rückmeldungen je Thema · Pilotwoche 1',
        'Thema: Leere Felder · Anzahl: 8 Meldungen · Aufgabe: Import prüfen',
        'Quelle: pilot.csv · Revision c41a7e2 · Zeilen 4–11 · Quelle zugeordnet',
        '„Vier Zeilen verlieren beim Einlesen eine Spalte.“'
      ].join('\n')
    )
  })

  it('trägt den Grund einer ungeprüften Zuordnung mit', () => {
    const text = evidenceQuote(pilot, pilot.rows[3]!, nativeBlocks.data, 'de')
    expect(text).toContain('Aufgabe: Kein Wert')
    expect(text.split('\n').at(-1)).toBe('Ungeprüft · Quelle fehlt')
    expect(evidenceQuote(pilot, pilot.rows[2]!, nativeBlocks.data, 'de')).toContain(
      'Quelle: pilot.csv · Revision 9b0d311 · Zeilen 17–19 · Ungeprüft · andere Revision'
    )
  })

  it('bleibt in der Länge, die der Composer annimmt', () => {
    const row = { ...pilot.rows[0]!, evidence: { ...pilot.rows[0]!.evidence!, excerpt: 'x'.repeat(4000) } }
    expect(evidenceQuote(pilot, row, nativeBlocks.data, 'de').length).toBeLessThanOrEqual(4096)
  })
})
