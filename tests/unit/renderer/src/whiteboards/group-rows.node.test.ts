import { describe, expect, it } from 'vitest'
import { boardKey, boardOfKey, groupRows, viewKey, viewOfKey } from '@src/renderer/src/whiteboards/group-rows'
import { searchRows } from '@src/renderer/src/whiteboards/search-rows'

/** Der Abschnitt Gruppen der Seitenleiste (whiteboards/04) mit den Boards im Baum (whiteboards/08). */

const groups = [
  { id: 'g-produkt', name: 'Produkt' },
  { id: 'g-konzept', name: 'Konzeption', parent: 'g-produkt' },
  { id: 'g-recherche', name: 'Recherche', parent: 'g-konzept' },
  { id: 'g-leer', name: 'Archivideen' }
]
const boards = [
  { id: 'b-skizze', name: 'Skizze', archived: false, group: 'g-konzept' },
  { id: 'b-plan', name: 'Plan', archived: false, group: 'g-konzept' },
  { id: 'b-interviews', name: 'Interviews', archived: false, group: 'g-recherche' },
  { id: 'b-alt', name: 'Alter Plan', archived: true, group: 'g-konzept' },
  { id: 'b-lose', name: 'Lose Notizen', archived: false }
]
const words = {
  ungrouped: 'Ohne Gruppe',
  count: (count: number) => `${count} Whiteboards`,
  expand: (name: string) => `${name} aufklappen`,
  collapse: (name: string) => `${name} zuklappen`
}
const base = { groups, boards, views: {}, collapsed: new Set<string>(), current: undefined, openBoard: undefined }

describe('groupRows', () => {
  it('zeigt Gruppen mit Einzug, darunter ihre Boards eine Ebene tiefer, und „Ohne Gruppe“ zuletzt', () => {
    const rows = groupRows({ ...base, current: 'g-konzept' }, words)

    expect(rows.map((row) => [row.key, row.depth ?? 0, row.meta, row.expanded])).toEqual([
      ['group:g-leer', 0, '0', undefined],
      ['group:g-produkt', 0, '0', true],
      ['group:g-konzept', 1, '2', true],
      ['group:g-recherche', 2, '1', true],
      ['board:b-interviews', 3, undefined, undefined],
      ['board:b-skizze', 2, undefined, undefined],
      ['board:b-plan', 2, undefined, undefined],
      ['ungrouped', 0, '1', true],
      ['board:b-lose', 1, undefined, undefined]
    ])
    expect(rows.filter((row) => row.current).map((row) => row.key)).toEqual(['group:g-konzept'])
    expect(rows[1]).toMatchObject({ toggleLabel: 'Produkt zuklappen', spokenMeta: '0 Whiteboards' })
    expect(rows.find((row) => row.key === 'board:b-plan')).toMatchObject({ icon: 'canvas', title: 'Plan' })
  })

  it('ordnet die Boards einer Gruppe nach ihrer eigenen Ansicht, angeheftete vorn', () => {
    const views = { 'g-konzept': { pinned: ['b-plan'], order: [] } }
    const rows = groupRows({ ...base, views, collapsed: new Set(['g-recherche']) }, words)

    expect(rows.map((row) => row.key).filter((key) => key.startsWith('board:'))).toEqual([
      'board:b-plan',
      'board:b-skizze',
      'board:b-lose'
    ])
  })

  it('lässt unter einem zugeklappten Zweig Untergruppen und Boards weg, auch unter „Ohne Gruppe“', () => {
    const rows = groupRows({ ...base, collapsed: new Set(['g-produkt', 'ungrouped']) }, words)

    expect(rows.map((row) => row.key)).toEqual(['group:g-leer', 'group:g-produkt', 'ungrouped'])
    expect(rows[1]).toMatchObject({ expanded: false, toggleLabel: 'Produkt aufklappen' })
    expect(rows[2]).toMatchObject({ expanded: false, toggleLabel: 'Ohne Gruppe aufklappen' })
  })

  it('markiert das offene Board im Baum, sonst keine Zeile', () => {
    const rows = groupRows({ ...base, openBoard: 'b-skizze' }, words)
    expect(rows.filter((row) => row.current).map((row) => row.key)).toEqual(['board:b-skizze'])
  })
})

describe('searchRows', () => {
  it('findet Boards und Gruppen auch in zugeklappten Zweigen; Gruppen mit Pfad', () => {
    const rows = searchRows({ ...base, query: ' ER ', current: 'g-recherche', openBoard: undefined }, words)

    expect(rows.map((row) => [row.key, row.title])).toEqual([
      ['board:b-interviews', 'Interviews'],
      ['group:g-recherche', 'Produkt / Konzeption / Recherche']
    ])
    expect(rows.find((row) => row.key === 'group:g-recherche')).toMatchObject({ current: true, meta: '1' })
  })

  it('lässt archivierte Boards weg und hat ohne Suchwort keine Treffer', () => {
    expect(searchRows({ ...base, query: 'plan', openBoard: 'b-plan' }, words)).toEqual([
      { key: 'board:b-plan', icon: 'canvas', title: 'Plan', current: true }
    ])
    expect(searchRows({ ...base, query: '  ' }, words)).toEqual([])
  })
})

describe('Schlüssel der Zeilen', () => {
  it('trennen Gruppen, Boards und die festen Ansichten', () => {
    expect(viewKey('all')).toBe('all')
    expect(viewKey('g1')).toBe('group:g1')
    expect(viewOfKey('group:g1')).toBe('g1')
    expect(viewOfKey('ungrouped')).toBe('ungrouped')
    expect(viewOfKey('group:')).toBeUndefined()
    expect(viewOfKey('fremd')).toBeUndefined()
    expect(boardOfKey(boardKey('b1'))).toBe('b1')
    expect(boardOfKey('board:')).toBeUndefined()
    expect(viewOfKey(boardKey('b1'))).toBeUndefined()
  })
})
