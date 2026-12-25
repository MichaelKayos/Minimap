/** Der Baum der Work Items (azure-devops/05): Einordnung, Kreise, Filter und zugeklappte Zeilen. */
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  backlogRows,
  backlogTree,
  type BacklogFilter,
  type BacklogRow
} from '@src/renderer/src/azure-devops/backlog-tree'
import type { BacklogItem } from '@src/shared/azure-devops/backlog'

const item = (id: number, parent?: number, more: Partial<BacklogItem> = {}): BacklogItem => ({
  id,
  title: `Eintrag ${id}`,
  edited: false,
  ...(parent !== undefined && { parent }),
  ...more
})
const all: BacklogFilter = { query: '', type: '', state: '' }
const rows = (items: BacklogItem[], filter: Partial<BacklogFilter> = {}, closed: number[] = []) =>
  backlogRows(backlogTree(items), { ...all, ...filter }, new Set(closed))
const shape = (list: BacklogRow[]) => list.map((row) => `${'-'.repeat(row.level - 1)}${row.item.id}`)

describe('Einordnung', () => {
  it('stellt jedes Work Item unter sein Elternteil, mit Ebene und Platz unter den Geschwistern', () => {
    const list = rows([item(1), item(2, 1), item(3, 2), item(4, 1), item(5)])
    expect(shape(list)).toEqual(['1', '-2', '--3', '-4', '5'])
    expect(list.map(({ position, size, count }) => [position, size, count])).toEqual([
      [1, 2, 2],
      [1, 2, 1],
      [1, 1, 0],
      [2, 2, 0],
      [2, 2, 0]
    ])
  })

  it('ein Elternteil außerhalb der Liste stellt das Work Item nach oben', () => {
    expect(shape(rows([item(2, 1100), item(3, 2)]))).toEqual(['2', '-3'])
  })

  it.each([
    ['sich selbst', [item(1, 1), item(2, 1)], ['1', '-2']],
    ['zwei einander', [item(1, 2), item(2, 1), item(3, 2)], ['1', '-2', '--3']],
    ['drei im Kreis, erreicht von außen', [item(1, 6), item(4, 5), item(5, 6), item(6, 4)], ['4', '-6', '--1', '--5']]
  ])('%s als Elternteil: Der Kreis endet beim kleinsten, nichts fehlt', (_, items, expected) => {
    expect(shape(rows(items))).toEqual(expected)
  })

  it('jedes Work Item steht genau einmal da, wie auch immer die Eltern zeigen', async () => {
    const items = fc
      .array(fc.option(fc.integer({ min: 1, max: 14 }), { nil: undefined }), { maxLength: 12 })
      .map((parents) => parents.map((parent, index) => item(index + 1, parent)))
    await fc.assert(
      fc.property(items, (list) => {
        const ids = rows(list).map((row) => row.item.id)
        expect(ids.sort((a, b) => a - b)).toEqual(list.map(({ id }) => id))
      }),
      { seed: 505, numRuns: 500 }
    )
  })

  it('eine Kette aus 20.000 Ebenen überläuft nicht', () => {
    const chain = Array.from({ length: 20_000 }, (_, index) => item(index + 1, index || undefined))
    expect(rows(chain).at(-1)?.level).toBe(20_000)
  })
})

describe('Backlog eines Teams (azure-devops/14)', () => {
  const items = [item(1), item(2, 1), item(3, 2), item(4, 2), item(5), item(6, 5)]
  const team = backlogTree(items, ({ id }) => id === 3 || id === 6)

  it('zeigt seine Work Items und darüber die Eltern anderer Teams, die nicht mitzählen', () => {
    const list = backlogRows(team, all, new Set())
    expect(shape(list)).toEqual(['1', '-2', '--3', '5', '-6'])
    expect(list.filter(({ outside }) => outside).map((row) => row.item.id)).toEqual([1, 2, 5])
    expect(team.items.map(({ id }) => id)).toEqual([3, 6])
    expect(list.map(({ count }) => count)).toEqual([1, 1, 0, 1, 0])
  })

  it('Eltern anderer Teams sind keine Treffer; zuklappen lassen sie sich ohne Filter', () => {
    expect(shape(backlogRows(team, { ...all, query: 'Eintrag 5' }, new Set()))).toEqual([])
    expect(shape(backlogRows(team, all, new Set([1])))).toEqual(['1', '5', '-6'])
  })
})

describe('Zuklappen', () => {
  const items = [item(1), item(2, 1), item(3, 2), item(4)]

  it('versteckt alles darunter; nur Zeilen mit Kindern sind auf oder zu', () => {
    const list = rows(items, {}, [1])
    expect(shape(list)).toEqual(['1', '4'])
    expect(list.map(({ expanded }) => expanded)).toEqual([false, undefined])
    expect(rows(items)[0]?.expanded).toBe(true)
  })

  it('gilt nicht, solange ein Filter gesetzt ist: Treffer bleiben zu sehen', () => {
    expect(shape(rows(items, { query: '3' }, [1, 2]))).toEqual(['1', '-2', '--3'])
  })
})

describe('Filter', () => {
  const items = [
    item(10, undefined, { type: 'Epic', state: 'Active', title: 'Rechnungen' }),
    item(11, 10, { type: 'Bug', state: 'New', title: 'Umlaute im Export' }),
    item(12, 10, { type: 'Bug', state: 'Active', title: 'Vorschau' }),
    item(20, undefined, { type: 'Epic', state: 'New' })
  ]

  it('Treffer behalten ihre Eltern; die sind als Umfeld gekennzeichnet', () => {
    const list = rows(items, { query: ' UMLAUTE ' })
    expect(list.map(({ item: { id }, context, size }) => [id, context, size])).toEqual([
      [10, true, 1],
      [11, false, 1]
    ])
  })

  it.each([
    [{ query: '12' }, [10, 12]],
    [{ type: 'Bug' }, [10, 11, 12]],
    [{ type: 'Bug', state: 'New' }, [10, 11]],
    [{ type: 'Epic', state: 'New' }, [20]],
    [{ query: 'gibt es nicht' }, []]
  ])('%o', (filter, ids) => {
    expect(rows(items, filter).map((row) => row.item.id)).toEqual(ids)
  })

  it('ein Work Item ohne Titel, Typ und Status ist über die Nummer zu finden', () => {
    expect(rows([{ id: 7, edited: true }], { query: '7' })).toHaveLength(1)
  })
})
