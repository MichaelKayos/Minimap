import data from '@fixtures/native-agent-sessions/data-pilot.json'
import { describe, expect, it } from 'vitest'
import { readNativeBlock } from '@src/shared/sessions/native-blocks'

describe('Datenblock im nativen Verlauf', () => {
  it('liest den Pilotdatensatz mit Spalten, Einheit, Quelle und Diagramm', () => {
    const block = readNativeBlock(data.pilot)
    expect(block).toMatchObject({ type: 'data', blockId: 'd-1', chart: { label: 'topic', value: 'count' } })
    if ('reason' in block || block.type !== 'data') throw new Error('kein Datenblock')
    expect(block.columns[1]).toEqual({ key: 'count', label: 'Anzahl', unit: 'Meldungen', kind: 'number' })
    expect(block.rows[3]?.cells).toEqual(['Export', 2, null])
  })

  it('fällt bei Zeilen mit falscher Zellenzahl auf die Textalternative zurück', () => {
    expect(readNativeBlock(data.cellsMismatch)).toMatchObject({ type: 'unsupported', original: 'data' })
  })

  it('fällt bei einem Diagramm über eine Textspalte auf die Textalternative zurück', () => {
    expect(readNativeBlock(data.chartOnText)).toMatchObject({ type: 'unsupported', original: 'data' })
  })

  it('fällt bei Text in einer Zahlenspalte auf die Textalternative zurück', () => {
    const rows = [{ ...data.pilot.rows[0], cells: ['Leere Felder', '8', 'Import prüfen'] }]
    expect(readNativeBlock({ ...data.pilot, rows })).toMatchObject({ type: 'unsupported', original: 'data' })
  })

  it('fällt bei doppelten Zeilen-, Spalten- oder Quellen-IDs auf die Textalternative zurück', () => {
    const rows = [data.pilot.rows[0], { ...data.pilot.rows[1], rowId: 'r-1' }]
    expect(readNativeBlock({ ...data.pilot, rows })).toMatchObject({ type: 'unsupported' })
    const sources = [...data.pilot.sources, { sourceId: 'pilot', label: 'andere.csv', revision: 'aaa' }]
    expect(readNativeBlock({ ...data.pilot, sources })).toMatchObject({ type: 'unsupported' })
    const columns = data.pilot.columns.map((column) => ({ ...column, key: 'x' }))
    expect(readNativeBlock({ ...data.pilot, columns })).toMatchObject({ type: 'unsupported' })
  })

  it('weist fremde Felder und unendliche Zahlen ab', () => {
    expect(readNativeBlock({ ...data.pilot, verified: true })).toMatchObject({ type: 'unsupported' })
    const rows = [{ ...data.pilot.rows[0], cells: ['Leere Felder', Infinity, 'Import prüfen'] }]
    expect(readNativeBlock({ ...data.pilot, rows })).toMatchObject({ type: 'unsupported' })
  })

  it('liest einen Beleg auf eine nicht genannte Quelle; die Zuordnung prüft erst die Ansicht', () => {
    expect(readNativeBlock(data.danglingSource)).toMatchObject({
      type: 'data',
      rows: [{ evidence: { sourceId: 'fehlt' } }]
    })
  })
})
