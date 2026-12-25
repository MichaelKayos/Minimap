import { describe, expect, it } from 'vitest'
import { cycleHit, tabHits } from '@src/renderer/src/frame/tab-list'

const rows = [{ title: 'Review breit' }, { title: 'Archiv' }, { title: 'ÜBERSICHT' }, { title: 'notes.md' }]

describe('tabHits (app-rahmen/99)', () => {
  it('ohne Suche stehen alle Tabs in der Folge der Leiste', () => {
    expect(tabHits(rows, '  ', 'de-DE')).toEqual(rows)
  })

  it('findet Teile des Titels ohne Rücksicht auf Groß und Klein, auch mit Umlauten', () => {
    expect(tabHits(rows, 'REV', 'de-DE').map(({ title }) => title)).toEqual(['Review breit'])
    expect(tabHits(rows, 'über', 'de-DE').map(({ title }) => title)).toEqual(['ÜBERSICHT'])
    expect(tabHits(rows, ' .md ', 'de-DE').map(({ title }) => title)).toEqual(['notes.md'])
  })

  it('ohne Treffer ist die Liste leer', () => {
    expect(tabHits(rows, 'xyz', 'en-US')).toEqual([])
  })
})

describe('cycleHit (app-rahmen/99)', () => {
  it('wandert mit ↑/↓ im Kreis', () => {
    expect(cycleHit(0, 1, 3)).toBe(1)
    expect(cycleHit(2, 1, 3)).toBe(0)
    expect(cycleHit(0, -1, 3)).toBe(2)
  })

  it('ohne Treffer bleibt die Markierung bei 0', () => {
    expect(cycleHit(0, 1, 0)).toBe(0)
  })
})
