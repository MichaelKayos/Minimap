import { describe, expect, it } from 'vitest'
import type { SessionLocation } from '@src/shared/session'
import { continuationsAmong, continuedInFrom } from '@src/shared/sessions/continuations'
import { sid, sids } from '@tests/fakes/session-id'
import type { SessionId } from '@src/shared/brands'

const nowhere = (): SessionLocation | undefined => undefined

describe('continuationsAmong', () => {
  it('zählt die alte ID als Vorgängerin der neuen', () => {
    const found = continuationsAmong(sids('alt', 'neu'), [], new Map([[sid('alt'), sid('neu')]]), nowhere)

    expect([...found.replaced]).toEqual(['alt'])
    expect(found.predecessors).toEqual(new Map([['neu', ['alt']]]))
  })

  it.each<SessionLocation>(['app', 'terminal', 'background'])(
    'lässt die alte ID für sich stehen, wenn sie wieder läuft (%s)',
    (location) => {
      const locationOf = (sessionId: SessionId) => (sessionId === 'alt' ? location : undefined)

      const found = continuationsAmong(sids('alt', 'neu'), [], new Map([[sid('alt'), sid('neu')]]), locationOf)

      expect(found.replaced.size).toBe(0)
      expect(found.predecessors.size).toBe(0)
    }
  )

  it('lässt die alte ID stehen, wenn die Nachfolgerin unbekannt ist', () => {
    // Sonst wäre die Unterhaltung nirgends mehr zu sehen.
    const found = continuationsAmong(sids('alt'), [], new Map([[sid('alt'), sid('neu')]]), nowhere)

    expect(found.replaced.size).toBe(0)
  })

  it('lässt die alte ID stehen, wenn sich die heutige nicht zeigen lässt', () => {
    const found = continuationsAmong(sids('alt'), sids('neu'), new Map([[sid('alt'), sid('neu')]]), nowhere)

    expect(found.replaced.size).toBe(0)
    expect(found.predecessors.size).toBe(0)
  })

  it('zählt eine alte ID, die das Agent SDK selbst weglässt, trotzdem als Vorgängerin', () => {
    const found = continuationsAmong(sids('neu'), sids('alt'), new Map([[sid('alt'), sid('neu')]]), nowhere)

    expect([...found.replaced]).toEqual(['alt'])
    expect(found.predecessors).toEqual(new Map([['neu', ['alt']]]))
  })

  it('nennt bei einer Kette die jüngste frühere ID zuerst', () => {
    const continuedIn = new Map([
      [sid('erste'), sid('zweite')],
      [sid('zweite'), sid('dritte')]
    ])

    const found = continuationsAmong(sids('erste', 'zweite', 'dritte'), [], continuedIn, nowhere)

    expect(found.replaced).toEqual(new Set(['erste', 'zweite']))
    expect(found.predecessors).toEqual(new Map([['dritte', ['zweite', 'erste']]]))
  })

  it('lässt im Kreis alle stehen', () => {
    const continuedIn = new Map([
      [sid('a'), sid('b')],
      [sid('b'), sid('a')]
    ])

    const found = continuationsAmong(sids('a', 'b'), [], continuedIn, nowhere)

    expect(found.replaced.size).toBe(0)
    expect(found.predecessors.size).toBe(0)
  })
})

describe('continuedInFrom', () => {
  it('nimmt die neue ID nach /bg aus dem alten Transkript', () => {
    expect(continuedInFrom([{ sessionId: sid('alt'), continuedIn: sid('neu') }, { sessionId: sid('neu') }])).toEqual(
      new Map([['alt', 'neu']])
    )
  })

  it('nimmt die alte ID nach /clear aus dem neuen Transkript', () => {
    expect(continuedInFrom([{ sessionId: sid('alt') }, { sessionId: sid('neu'), clearedFrom: sid('alt') }])).toEqual(
      new Map([['alt', 'neu']])
    )
  })

  it('lässt das alte Transkript vor dem Vermerk im neuen gelten', () => {
    const links = [
      { sessionId: sid('alt'), continuedIn: sid('hintergrund') },
      { sessionId: sid('geleert'), clearedFrom: sid('alt') }
    ]

    expect(continuedInFrom(links)).toEqual(new Map([['alt', 'hintergrund']]))
  })

  it('nimmt bei zwei Vermerken auf dieselbe ID fest die kleinere, gleich in welcher Reihenfolge', () => {
    const b = { sessionId: sid('b'), clearedFrom: sid('alt') }
    const a = { sessionId: sid('a'), clearedFrom: sid('alt') }

    expect(continuedInFrom([b, a])).toEqual(new Map([['alt', 'a']]))
    expect(continuedInFrom([a, b])).toEqual(new Map([['alt', 'a']]))
  })
})
