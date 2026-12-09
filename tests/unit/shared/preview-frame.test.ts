import { describe, expect, it } from 'vitest'
import { frameUrl, isHtmlFile, ticketOf } from '../../../src/shared/preview-frame'

const ticket = 'a'.repeat(64)

describe('frameUrl und ticketOf', () => {
  it('baut die Adresse aus Ticket und Version', () => {
    expect(frameUrl(ticket, 3)).toBe(`minimap-preview://${ticket}/?v=3`)
  })

  it('liest das Ticket aus der Adresse, mit oder ohne Version', () => {
    expect(ticketOf(frameUrl(ticket, 3))).toBe(ticket)
    expect(ticketOf(`minimap-preview://${ticket}/`)).toBe(ticket)
  })

  it.each([
    ['eine andere Adresse', 'https://example.org/'],
    ['ein zu kurzes Ticket', `minimap-preview://${'a'.repeat(63)}/?v=1`],
    ['Großbuchstaben', `minimap-preview://${'A'.repeat(64)}/?v=1`],
    ['einen Pfad', `minimap-preview://${ticket}/andere.css`],
    ['eine Version ohne Zahl', `minimap-preview://${ticket}/?v=x`],
    ['nichts', '']
  ])('kennt kein Ticket für %s', (_case, url) => {
    expect(ticketOf(url)).toBeUndefined()
  })
})

describe('isHtmlFile', () => {
  it.each([
    ['a.html', true],
    ['docs/A.HTM', true],
    ['a.html.md', false],
    ['html', false]
  ])('%s: %s', (name, expected) => {
    expect(isHtmlFile(name)).toBe(expected)
  })
})
