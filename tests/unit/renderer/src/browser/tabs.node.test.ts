import { describe, expect, it } from 'vitest'
import { followedSource, neighbourAfterClose, surfaceOf, tabKeyTarget } from '@src/renderer/src/browser/tabs'
import { emptyGuest } from '@src/shared/browser'

const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/' } as const

describe('Tableiste des Studios (Konzept §4)', () => {
  it('wandert mit Pfeilen im Kreis und springt mit Home und End zum Rand', () => {
    expect(tabKeyTarget('ArrowRight', 2, 3)).toBe(0)
    expect(tabKeyTarget('ArrowLeft', 0, 3)).toBe(2)
    expect(tabKeyTarget('Home', 2, 3)).toBe(0)
    expect(tabKeyTarget('End', 0, 3)).toBe(2)
    expect(tabKeyTarget('Enter', 0, 3)).toBeUndefined()
  })

  it('fokussiert nach dem Schließen den Nachbarn oder „Neuer Tab“', () => {
    expect(neighbourAfterClose(['a', 'b', 'c'], 'b')).toBe('c')
    expect(neighbourAfterClose(['a', 'b', 'c'], 'c')).toBe('b')
    expect(neighbourAfterClose(['a'], 'a')).toBe('new-tab')
  })
})

describe('Fläche eines Tabs', () => {
  it('nennt die Fehlerflächen nach Grund', () => {
    expect(surfaceOf({ source: dev })).toBe('guest')
    expect(surfaceOf({ source: dev, problem: 'invalid-address' })).toBe('blocked')
    expect(surfaceOf({ source: dev, problem: 'blocked-origin' })).toBe('blocked')
    expect(surfaceOf({ source: dev, problem: 'failed' })).toBe('unreachable')
    expect(surfaceOf({ source: { kind: 'file', path: 'a.html' }, problem: 'failed' })).toBe('failed')
    expect(surfaceOf({ source: dev, problem: 'capability-unavailable' })).toBe('unavailable')
  })

  it('bleibt nach einem Absturz beendet, auch wenn danach eine Zeitgrenze kommt', () => {
    expect(surfaceOf({ source: dev, guest: { ...emptyGuest('t'), crashed: true }, problem: 'timeout' })).toBe('crashed')
  })

  it('folgt der Route auf derselben Herkunft, nicht auf einer anderen', () => {
    expect(followedSource(dev, 'http://localhost:5173/kunden?x=1')).toEqual({ ...dev, route: '/kunden?x=1' })
    expect(followedSource(dev, 'https://example.com/')).toEqual(dev)
  })
})
