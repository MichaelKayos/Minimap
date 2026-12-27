import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { ariaSort, nextSort, sortMark, sortRows, type SortState } from '@src/renderer/src/costs/table-sort'

afterEach(() => setLanguage('de'))

type Key = 'title' | 'usd'
interface Row {
  id: string
  title: string
  usd?: number
}
const rows: Row[] = [
  { id: 'a', title: 'Zeile', usd: 2 },
  { id: 'b', title: 'Ärger', usd: 5 },
  { id: 'c', title: 'apfel', usd: 2 },
  { id: 'd', title: 'Ohne Preis' },
  { id: 'e', title: 'Bau 10', usd: 2 },
  { id: 'f', title: 'Bau 9', usd: 1 }
]
const valueOf = (row: Row, key: Key) => row[key]
const ids = (state: SortState<Key>) => sortRows(rows, state, valueOf).map((row) => row.id)

describe('Sortieren der Kostentabellen (kosten/07)', () => {
  it('sortiert Zahlen absteigend, Gleiche in der Reihenfolge der Eingabe, ohne Wert zuletzt', () => {
    expect(ids({ key: 'usd', direction: 'descending' })).toEqual(['b', 'a', 'c', 'e', 'f', 'd'])
    expect(ids({ key: 'usd', direction: 'ascending' })).toEqual(['f', 'a', 'c', 'e', 'b', 'd'])
  })

  it('sortiert Text nach der Sprache, Zahlen im Text der Größe nach', () => {
    expect(ids({ key: 'title', direction: 'ascending' })).toEqual(['c', 'b', 'f', 'e', 'd', 'a'])
    expect(ids({ key: 'title', direction: 'descending' })).toEqual(['a', 'd', 'e', 'f', 'b', 'c'])
  })

  it('ändert die Eingabe nicht', () => {
    const before = rows.map((row) => row.id)
    sortRows(rows, { key: 'usd', direction: 'ascending' }, valueOf)
    expect(rows.map((row) => row.id)).toEqual(before)
  })

  it('kehrt die Richtung derselben Spalte um, eine neue beginnt mit ihrer ersten Richtung', () => {
    const current: SortState<Key> = { key: 'usd', direction: 'descending' }
    expect(nextSort(current, { key: 'usd' })).toEqual({ key: 'usd', direction: 'ascending' })
    expect(nextSort({ key: 'usd', direction: 'ascending' }, { key: 'usd' })).toEqual({
      key: 'usd',
      direction: 'descending'
    })
    expect(nextSort(current, { key: 'title', firstDirection: 'ascending' })).toEqual({
      key: 'title',
      direction: 'ascending'
    })
    expect(nextSort(current, { key: 'title' })).toEqual({ key: 'title', direction: 'descending' })
  })

  it('nennt aria-sort und Pfeil nur an der sortierten Spalte', () => {
    const state: SortState<Key> = { key: 'usd', direction: 'descending' }
    expect(ariaSort(state, 'usd')).toBe('descending')
    expect(ariaSort(state, 'title')).toBeUndefined()
    expect(sortMark(state, 'usd')).toBe('↓')
    expect(sortMark({ key: 'usd', direction: 'ascending' }, 'usd')).toBe('↑')
    expect(sortMark(state, 'title')).toBe('')
  })
})
