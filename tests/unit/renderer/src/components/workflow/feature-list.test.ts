import { describe, expect, it } from 'vitest'
import type { AttentionCounts } from '../../../../../../src/shared/workflow/board'
import { feature, snapshot } from '../../../../builders'
import { featureStats, isSearchKey, openTotal, rootNotices, shownFeatures, sunsetCount, visibleFeatures } from '../../../../../../src/renderer/src/components/workflow/feature-list'
import { standardTickets, ticket } from '../../../../../../src/renderer/src/components/workflow/workflow-fixture'

const alpha = feature({ description: 'Erstes Feature.' })
const beta = feature({ id: 'beta', title: 'Beta', path: '.scratch/beta' })
const gone = feature({ id: 'gamma', title: 'Gamma', path: '.scratch/gamma', sunset: true })
const quiet = (): AttentionCounts => ({ needsYou: 0, running: 0 })

describe('visibleFeatures und sunsetCount', () => {
  it('Eingestellte nur mit „Eingestellte zeigen“', () => {
    expect(visibleFeatures([alpha, gone], false)).toEqual([alpha])
    expect(visibleFeatures([alpha, gone], true)).toEqual([alpha, gone])
    expect(sunsetCount([alpha, gone, beta])).toBe(1)
  })
})

describe('shownFeatures', () => {
  it('sucht in Titel, ID, Pfad und Beschreibung', () => {
    expect(shownFeatures([alpha, beta], 'erstes', quiet)).toEqual([alpha])
    expect(shownFeatures([alpha, beta], '  ', quiet)).toEqual([alpha, beta])
    expect(shownFeatures([alpha, beta], 'xyz', quiet)).toEqual([])
  })

  it('stellt Features, die dich brauchen, nach oben, dann laufende', () => {
    const attention = (id: string): AttentionCounts => (id === 'beta' ? { needsYou: 1, running: 0 } : id === 'gamma' ? { needsYou: 0, running: 1 } : { needsYou: 0, running: 0 })
    expect(shownFeatures([alpha, gone, beta], '', attention).map(({ id }) => id)).toEqual(['beta', 'gamma', 'alpha'])
  })
})

describe('featureStats', () => {
  it('zählt je Feature und rechnet die Anteile für den Balken', () => {
    const tickets = [...standardTickets(), ticket('04', { status: 'archived' })]
    const stats = featureStats([alpha, beta], (id) => tickets.filter(({ feature: owner }) => owner === id), tickets)
    expect(stats.get('alpha')).toEqual({ open: 2, blocked: 1, closed: 1, archived: 1, total: 4, done: (1 / 3) * 100, stuck: (1 / 3) * 100 })
    expect(stats.get('beta')).toEqual({ open: 0, blocked: 0, closed: 0, archived: 0, total: 0, done: 0, stuck: 0 })
    expect(openTotal(stats)).toBe(2)
  })
})

describe('rootNotices', () => {
  it('ohne Stand nichts', () => {
    expect(rootNotices(undefined, 0)).toEqual({ problem: undefined, missingInEmpty: false, unreadable: [], unreadableMore: 0 })
  })

  it('ein fehlender Ordner steht ohne Features im leeren Zustand', () => {
    expect(rootNotices(snapshot({ problem: 'missing' }), 0).missingInEmpty).toBe(true)
    expect(rootNotices(snapshot({ problem: 'missing' }), 1).missingInEmpty).toBe(false)
    expect(rootNotices(snapshot({ problem: 'unreadable' }), 0)).toMatchObject({ problem: 'unreadable', missingInEmpty: false })
  })

  it('nennt drei unlesbare Dateien und zählt den Rest', () => {
    const notices = rootNotices(snapshot({ unreadable: ['a', 'b', 'c', 'd', 'e'] }), 1)
    expect(notices.unreadable).toEqual(['a', 'b', 'c'])
    expect(notices.unreadableMore).toBe(2)
  })
})

describe('isSearchKey', () => {
  const press = (key: string, fields: Partial<KeyboardEvent> = {}) => ({ key, altKey: false, shiftKey: false, defaultPrevented: false, ...fields })

  it('Strg/Cmd+F, auch groß', () => {
    expect(isSearchKey(press('f'), true, false)).toBe(true)
    expect(isSearchKey(press('F'), true, false)).toBe(true)
  })

  it('nicht ohne Modifikator, mit Alt oder Umschalt, nicht unter einem Dialog', () => {
    expect(isSearchKey(press('f'), false, false)).toBe(false)
    expect(isSearchKey(press('f', { altKey: true }), true, false)).toBe(false)
    expect(isSearchKey(press('f', { shiftKey: true }), true, false)).toBe(false)
    expect(isSearchKey(press('f'), true, true)).toBe(false)
    expect(isSearchKey(press('g'), true, false)).toBe(false)
  })

  it('nicht, wenn die Taste schon behandelt ist (Session-Suche der Seitenleiste)', () => {
    expect(isSearchKey(press('f', { defaultPrevented: true }), true, false)).toBe(false)
  })
})
