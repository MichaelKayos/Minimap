import { describe, expect, it } from 'vitest'
import { createPreviewTickets, LOADS_PER_VERSION } from '../../../../src/main/explorer/preview-tickets'
import { frameAddressOf, frameUrl, type PreviewTicket } from '../../../../src/shared/preview-frame'

const tickets = createPreviewTickets()
const { issueTicket, targetOf, isCurrent, load } = tickets
const target = { environmentPath: '/projekt', slot: 'primary', entry: 'index.html' } as const

describe('preview-tickets', () => {
  it('stellt ein Ticket aus, das sein Ziel kennt', () => {
    const issued = issueTicket(target)
    const url = issued.nextUrl()
    expect(issued.ticket).toMatch(/^[0-9a-f]{64}$/)
    expect(url).toBe(frameUrl(issued.ticket, 1))
    expect(targetOf(url)).toEqual(target)
    issued.dispose()
  })

  it('nimmt den Zufall von dem, der die Tabelle baut', () => {
    const fixed = createPreviewTickets((size) => new Uint8Array(size).fill(0xab))
    expect(fixed.issueTicket(target).ticket).toBe('ab'.repeat(32))
  })

  it('gibt derselben Datei in beiden Hälften je ein eigenes Ticket', () => {
    const primary = issueTicket({ environmentPath: '/projekt', slot: 'primary', entry: 'index.html' })
    const secondary = issueTicket({ environmentPath: '/projekt', slot: 'secondary', entry: 'index.html' })
    expect(primary.ticket).not.toBe(secondary.ticket)
    expect(targetOf(primary.nextUrl())?.slot).toBe('primary')
    expect(targetOf(secondary.nextUrl())?.slot).toBe('secondary')
    primary.dispose()
    secondary.dispose()
  })

  it('kennt ein beendetes Ticket nicht mehr, auch nach zweimal Beenden', () => {
    const issued = issueTicket(target)
    const url = issued.nextUrl()
    issued.dispose()
    expect(targetOf(url)).toBeUndefined()
    expect(isCurrent(url)).toBe(false)
    expect(load(url, 0)).toBeUndefined()
    expect(() => issued.dispose()).not.toThrow()
  })

  it('kennt ein unbekanntes Ticket und eine fremde Adresse nicht', () => {
    expect(targetOf(frameUrl('b'.repeat(64) as PreviewTicket, 1))).toBeUndefined()
    expect(targetOf('https://example.com/')).toBeUndefined()
    expect(isCurrent('')).toBe(false)
  })
})

describe('preview-tickets: nur die aktuelle Version lädt (html-vorschau 4.4)', () => {
  it('lässt nur die zuletzt ausgegebene Version zu, auch mit Fragment', () => {
    const issued = issueTicket(target)
    const first = issued.nextUrl()
    expect(isCurrent(first)).toBe(true)
    expect(isCurrent(`${first}#unten`)).toBe(true)
    const second = issued.nextUrl()
    expect(isCurrent(first)).toBe(false)
    expect(isCurrent(second)).toBe(true)
    // Eine selbst gebaute Version ist keine ausgegebene.
    expect(isCurrent(frameUrl(issued.ticket, 99))).toBe(false)
    // Wer der Rahmen ist, sagt jede Version.
    expect(targetOf(first)).toEqual(target)
    issued.dispose()
  })

  it('liefert eine Version höchstens LOADS_PER_VERSION-mal je Zeitfenster aus, eine neue Version zählt neu', () => {
    const issued = issueTicket(target)
    const url = issued.nextUrl()
    for (let index = 0; index < LOADS_PER_VERSION.limit; index++) expect(load(url, index)).toEqual(target)
    expect(load(url, LOADS_PER_VERSION.limit)).toBeUndefined()
    expect(load(url, LOADS_PER_VERSION.windowMs)).toEqual(target)

    const next = issued.nextUrl()
    expect(load(url, LOADS_PER_VERSION.windowMs)).toBeUndefined()
    for (let index = 0; index < LOADS_PER_VERSION.limit; index++) expect(load(next, LOADS_PER_VERSION.windowMs)).toEqual(target)
    issued.dispose()
  })

  it('liest das Ticket aus der Adresse', () => {
    const issued = issueTicket(target)
    expect(frameAddressOf(issued.nextUrl())?.ticket).toBe(issued.ticket)
    issued.dispose()
  })
})
