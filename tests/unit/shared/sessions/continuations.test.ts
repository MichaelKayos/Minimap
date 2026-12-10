import { describe, expect, it } from 'vitest'
import type { SessionLocation } from '../../../../src/shared/session'
import { continuationsAmong, continuedInFrom } from '../../../../src/shared/sessions/continuations'

const nowhere = (): SessionLocation | undefined => undefined

describe('continuationsAmong', () => {
  it('zählt die alte ID als Vorgängerin der neuen', () => {
    const found = continuationsAmong(['alt', 'neu'], [], new Map([['alt', 'neu']]), nowhere)

    expect([...found.replaced]).toEqual(['alt'])
    expect(found.predecessors).toEqual(new Map([['neu', ['alt']]]))
  })

  it.each<SessionLocation>(['app', 'terminal', 'background'])(
    'lässt die alte ID für sich stehen, wenn sie wieder läuft (%s)',
    (location) => {
      const locationOf = (sessionId: string) => (sessionId === 'alt' ? location : undefined)

      const found = continuationsAmong(['alt', 'neu'], [], new Map([['alt', 'neu']]), locationOf)

      expect(found.replaced.size).toBe(0)
      expect(found.predecessors.size).toBe(0)
    }
  )

  it('lässt die alte ID stehen, wenn die Nachfolgerin unbekannt ist', () => {
    // Sonst wäre die Unterhaltung nirgends mehr zu sehen.
    const found = continuationsAmong(['alt'], [], new Map([['alt', 'neu']]), nowhere)

    expect(found.replaced.size).toBe(0)
  })

  it('lässt die alte ID stehen, wenn sich die heutige nicht zeigen lässt', () => {
    const found = continuationsAmong(['alt'], ['neu'], new Map([['alt', 'neu']]), nowhere)

    expect(found.replaced.size).toBe(0)
    expect(found.predecessors.size).toBe(0)
  })

  it('zählt eine alte ID, die das Agent SDK selbst weglässt, trotzdem als Vorgängerin', () => {
    const found = continuationsAmong(['neu'], ['alt'], new Map([['alt', 'neu']]), nowhere)

    expect([...found.replaced]).toEqual(['alt'])
    expect(found.predecessors).toEqual(new Map([['neu', ['alt']]]))
  })

  it('nennt bei einer Kette die jüngste frühere ID zuerst', () => {
    const continuedIn = new Map([
      ['erste', 'zweite'],
      ['zweite', 'dritte']
    ])

    const found = continuationsAmong(['erste', 'zweite', 'dritte'], [], continuedIn, nowhere)

    expect(found.replaced).toEqual(new Set(['erste', 'zweite']))
    expect(found.predecessors).toEqual(new Map([['dritte', ['zweite', 'erste']]]))
  })

  it('lässt im Kreis alle stehen', () => {
    const continuedIn = new Map([
      ['a', 'b'],
      ['b', 'a']
    ])

    const found = continuationsAmong(['a', 'b'], [], continuedIn, nowhere)

    expect(found.replaced.size).toBe(0)
    expect(found.predecessors.size).toBe(0)
  })
})

describe('continuedInFrom', () => {
  it('nimmt die neue ID nach /bg aus dem alten Transkript', () => {
    expect(continuedInFrom([{ sessionId: 'alt', continuedIn: 'neu' }, { sessionId: 'neu' }])).toEqual(
      new Map([['alt', 'neu']])
    )
  })

  it('nimmt die alte ID nach /clear aus dem neuen Transkript', () => {
    expect(continuedInFrom([{ sessionId: 'alt' }, { sessionId: 'neu', clearedFrom: 'alt' }])).toEqual(
      new Map([['alt', 'neu']])
    )
  })

  it('lässt das alte Transkript vor dem Vermerk im neuen gelten', () => {
    const links = [
      { sessionId: 'alt', continuedIn: 'hintergrund' },
      { sessionId: 'geleert', clearedFrom: 'alt' }
    ]

    expect(continuedInFrom(links)).toEqual(new Map([['alt', 'hintergrund']]))
  })

  it('nimmt bei zwei Vermerken auf dieselbe ID fest die kleinere, gleich in welcher Reihenfolge', () => {
    const b = { sessionId: 'b', clearedFrom: 'alt' }
    const a = { sessionId: 'a', clearedFrom: 'alt' }

    expect(continuedInFrom([b, a])).toEqual(new Map([['alt', 'a']]))
    expect(continuedInFrom([a, b])).toEqual(new Map([['alt', 'a']]))
  })
})
