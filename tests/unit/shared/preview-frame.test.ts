import { describe, expect, it } from 'vitest'
import { isHtmlFile, type FilePreview } from '@src/shared/explorer'
import {
  frameAddressOf,
  frameNavigation,
  framed,
  frameUrl,
  linkRequestOf,
  PREVIEW_SCHEME,
  type PreviewTicket
} from '@src/shared/preview-frame'

const ticket = 'a'.repeat(64) as PreviewTicket

describe('frameUrl und frameAddressOf', () => {
  it('baut die Adresse aus Ticket und Version', () => {
    expect(frameUrl(ticket, 3)).toBe(`minimap-preview://${ticket}/?v=3`)
  })

  it('liest Ticket und Version aus der Adresse', () => {
    expect(frameAddressOf(frameUrl(ticket, 3))).toEqual({ ticket, version: 3 })
  })

  it('übergeht ein Fragment (`#abschnitt` nach einem Sprung in der Seite)', () => {
    expect(frameAddressOf(`${frameUrl(ticket, 2)}#unten`)).toEqual({ ticket, version: 2 })
  })

  it.each([
    ['eine andere Adresse', 'https://example.org/'],
    ['ein zu kurzes Ticket', `minimap-preview://${'a'.repeat(63)}/?v=1`],
    ['Großbuchstaben', `minimap-preview://${'A'.repeat(64)}/?v=1`],
    ['einen Pfad', `minimap-preview://${ticket}/andere.css`],
    ['eine Version ohne Zahl', `minimap-preview://${ticket}/?v=x`],
    ['keine Version', `minimap-preview://${ticket}/`],
    ['nichts', '']
  ])('kennt keine Adresse für %s', (_case, url) => {
    expect(frameAddressOf(url)).toBeUndefined()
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

describe('frameNavigation: Rahmen der HTML-Vorschau bleiben bei ihrem Ticket (html-vorschau 4.3)', () => {
  const current = frameUrl(ticket, 2)
  const isCurrent = (url: string): boolean => url === current

  it('lässt einen Rahmen zur aktuellen Adresse eines gültigen Tickets', () => {
    expect(frameNavigation(current, isCurrent)).toEqual({ action: 'allow' })
  })

  it('macht aus http und https eine Anfrage mit genau dieser Adresse', () => {
    expect(frameNavigation('https://example.com/hilfe', isCurrent)).toEqual({
      action: 'ask',
      address: 'https://example.com/hilfe'
    })
    expect(frameNavigation('http://example.com/hilfe', isCurrent)).toEqual({
      action: 'ask',
      address: 'http://example.com/hilfe'
    })
  })

  it('verhindert alles andere', () => {
    for (const target of [
      frameUrl('b'.repeat(64) as PreviewTicket, 1),
      frameUrl(ticket, 3),
      'https://user:geheim@example.com/',
      'file:///C:/x.html',
      'javascript:alert(1)',
      'data:text/html,x',
      'about:blank',
      `${PREVIEW_SCHEME}://${ticket}/andere.css`,
      ''
    ]) {
      expect(frameNavigation(target, isCurrent), target).toEqual({ action: 'deny' })
    }
  })
})

describe('linkRequestOf', () => {
  it('meldet die Hälfte und die Datei des Rahmens mit der Adresse (Plan, Punkt 4)', () => {
    expect(linkRequestOf({ slot: 'p2', entry: 'docs/Seite.html' }, 'https://example.com/')).toEqual({
      slot: 'p2',
      path: 'docs/Seite.html',
      address: 'https://example.com/'
    })
  })

  it('meldet nichts ohne Ziel des Rahmens', () => {
    expect(linkRequestOf(undefined, 'https://example.com/')).toBeUndefined()
  })
})

describe('framed', () => {
  const url = frameUrl('c'.repeat(64) as PreviewTicket, 2)
  const text: FilePreview = { kind: 'text', text: '<p>', truncated: false, hash: 'abc' }

  it('gibt Text die Adresse des Rahmens', () => {
    expect(framed(text, url)).toEqual({ ...text, frameUrl: url })
  })

  it.each<[string, FilePreview]>([
    ['Text, zu groß zum Rendern', { ...text, truncated: true, tooLargeToRender: true }],
    ['ein Bild', { kind: 'image', mimeType: 'image/png', data: new Uint8Array() }],
    ['keine Vorschau', { kind: 'none' }],
    ['nichts zu lesen', { kind: 'unavailable', reason: 'missing' }]
  ])('lässt %s, wie es ist', (_case, preview) => {
    expect(framed(preview, url)).toEqual(preview)
  })
})
