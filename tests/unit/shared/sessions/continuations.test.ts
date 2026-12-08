import { describe, expect, it } from 'vitest'
import type { SessionLocation } from '../../../../src/shared/session'
import { continuationsAmong } from '../../../../src/shared/sessions/continuations'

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
