// agent-driven-interactions/34: der interne Verweis auf eine Interaktion, wie ihn ein Terminal zeigt.
import { describe, expect, it } from 'vitest'
import { interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionLink, interactionLinksIn, interactionOfLink } from '@src/shared/interactions/terminal-link'

const id = (text: string) => interactionIdFrom(text)!

describe('interner Verweis auf eine Interaktion', () => {
  it('trägt nur die ID, keine Zugangsdaten, und liest sie zurück', () => {
    const link = interactionLink(id('navigation-1'))
    expect(link).toBe('minimap://interaction/navigation-1')
    expect(interactionOfLink(link)).toBe('navigation-1')
    expect(interactionOfLink('MINIMAP://interaction/a.b_c')).toBe('a.b_c')
  })

  it.each([
    'minimap://interaction/',
    'minimap://interaction/-x',
    'minimap://interaction/a/b',
    'minimap://interaction/a?token=1',
    'minimap://interaction/a#b',
    'minimap://session/a',
    'minimap-interaction://package/a',
    'https://interaction/a',
    `minimap://interaction/${'a'.repeat(65)}`
  ])('liest aus %s keine Interaktion', (uri) => {
    expect(interactionOfLink(uri)).toBeUndefined()
  })

  it('findet Verweise im sichtbaren Text, ohne den Punkt am Satzende', () => {
    const text = 'Siehe minimap://interaction/nav-1. Und (minimap://interaction/b2) hier'
    expect(interactionLinksIn(text)).toEqual([
      { start: 6, end: 33, uri: 'minimap://interaction/nav-1' },
      { start: 40, end: 64, uri: 'minimap://interaction/b2' }
    ])
    expect(interactionLinksIn('minimap://interaction/ und https://example.com')).toEqual([])
  })
})
