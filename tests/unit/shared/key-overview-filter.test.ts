import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { buildKeyOverview } from '@src/shared/key-overview'
import { filterOverview, type FoundArea, type FoundRow } from '@src/shared/key-overview-filter'

const mac = buildKeyOverview({ host: 'darwin', window: 'environment', m: messagesFor('de') })
const windows = buildKeyOverview({ host: 'win32', window: 'environment', m: messagesFor('de') })
const macEn = buildKeyOverview({ host: 'darwin', window: 'environment', m: messagesFor('en') })

const rows = (areas: FoundArea[]): FoundRow[] => areas.flatMap((area) => area.rows)
const firstIds = (areas: FoundArea[]): string[] => rows(areas).map((row) => row.ids[0]!)

describe('Filter der Übersicht (hotkeys-anzeigen/02)', () => {
  it('ohne Suchtext alles, ohne Treffer', () => {
    for (const query of ['', '   ']) {
      const all = filterOverview(mac, query)
      expect(all.map(({ id }) => id)).toEqual(mac.map(({ id }) => id))
      expect(rows(all).length).toBe(mac.flatMap((area) => area.rows).length)
      expect(rows(all).every(({ found }) => found.action === undefined && found.keys.length === 0)).toBe(true)
      expect(all.every(({ titleFound }) => titleFound === undefined)).toBe(true)
    }
  })

  it('findet nach Taste, wie sie dasteht: „shift+r“, „cmd+k“, ohne Groß- und Kleinschreibung', () => {
    const found = filterOverview(mac, 'shift+r')
    expect(found.map(({ id }) => id)).toEqual(['go'])
    expect(firstIds(found)).toEqual(['go-backToGrid'])
    expect(rows(found)[0]!.found.keys).toEqual([0])
    expect(firstIds(filterOverview(mac, 'CMD+K'))).toEqual(['app-search'])
  })

  it('Leerzeichen in der Tastensuche zählen nicht', () => {
    expect(firstIds(filterOverview(mac, 'cmd + shift + r'))).toEqual(['go-backToGrid'])
  })

  it('nur Tasten des eigenen Systems: „cmd+k“ findet unter Windows nichts', () => {
    expect(filterOverview(windows, 'cmd+k')).toEqual([])
    expect(firstIds(filterOverview(windows, 'ctrl+k'))).toEqual(['app-search'])
  })

  it('markiert die Taste unter mehreren, die passt', () => {
    const row = rows(filterOverview(mac, 'cmd+f')).find(({ ids }) => ids.includes('board-search'))
    expect(row?.found.keys).toEqual([1])
  })

  it('findet nach Aktion und gibt die Stelle für die Markierung', () => {
    const found = filterOverview(mac, 'NEUE session')
    const row = rows(found).find(({ ids }) => ids[0] === 'new-session')
    expect(row?.found.action).toEqual({ start: 0, end: 12 })
    expect(row?.action.slice(row.found.action!.start, row.found.action!.end)).toBe('Neue Session')
  })

  it('findet nach Ort', () => {
    const found = filterOverview(mac, 'leseansicht')
    const row = rows(found).find(({ ids }) => ids[0] === 'pane-escape')
    expect(row?.found.where).toEqual({ start: 0, end: 11 })
    expect(row?.found.action).toBeUndefined()
  })

  it('findet nach Bereich: dann der ganze Bereich', () => {
    const found = filterOverview(mac, 'gehe zu')
    const go = found.find(({ id }) => id === 'go')
    expect(go?.titleFound).toEqual({ start: 0, end: 7 })
    expect(go?.rows.length).toBe(mac.find(({ id }) => id === 'go')?.rows.length)
  })

  it('leere Bereiche fallen weg; nichts gefunden ist eine leere Liste', () => {
    expect(filterOverview(mac, 'tickets suchen').map(({ id }) => id)).toEqual(['board'])
    expect(filterOverview(mac, 'xyzzy')).toEqual([])
  })

  it('findet Pfeiltasten nach Namen, die Beschriftung bleibt ← ↑ → ↓', () => {
    for (const query of ['pfeil', 'Pfeil links', 'rechts', 'hoch', 'runter']) {
      const row = rows(filterOverview(mac, query)).find(({ ids }) => ids.includes('grid-move'))
      expect(row?.keys, query).toEqual(['←', '↑', '→', '↓'])
      expect(row?.found.keys.length, query).toBeGreaterThan(0)
    }
    const left = rows(filterOverview(mac, 'pfeil links')).find(({ ids }) => ids.includes('grid-move'))
    expect(left?.found.keys).toEqual([0])
    expect(firstIds(filterOverview(mac, 'cmd+alt+pfeil runter'))).toContain('go-paneDown')
  })

  it('findet Pfeiltasten auf Englisch nach „arrow“, „left“, „up“ …', () => {
    for (const query of ['arrow', 'left', 'right', 'up', 'down']) {
      const found = rows(filterOverview(macEn, query)).find(({ ids }) => ids.includes('grid-move'))
      expect(found?.found.keys.length, query).toBeGreaterThan(0)
    }
    expect(rows(filterOverview(mac, 'arrow'))).toEqual([])
  })

  it('findet Pos1 und Ende auch als „home“ und „end“', () => {
    for (const [areas, query] of [
      [mac, 'home'],
      [mac, 'end'],
      [mac, 'pos1'],
      [macEn, 'home'],
      [macEn, 'end']
    ] as const) {
      const row = rows(filterOverview(areas, query)).find(({ ids }) => ids.includes('grid-first-last'))
      expect(row?.found.keys.length, query).toBe(1)
    }
    expect(rows(filterOverview(mac, 'home')).find(({ ids }) => ids.includes('grid-first-last'))?.keys).toEqual([
      'Pos1',
      'Ende'
    ])
  })
})
