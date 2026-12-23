// agent-driven-interactions/34: Verweise auf Interaktionen als sichtbarer Text im Terminal.
import { describe, expect, it, vi } from 'vitest'
import type { BufferReader } from '@src/renderer/src/terminal/file-links'
import { internalLinkProvider, internalLinksAt } from '@src/renderer/src/terminal/internal-links'

/** Ein Puffer aus Zeilen, je Zeichen eine Zelle; `wrapped`: umgebrochen wegen der Breite. */
function bufferOf(...rows: (string | { text: string; wrapped: true })[]): BufferReader {
  const lines = rows.map((row) => {
    const { text, wrapped } = typeof row === 'string' ? { text: row, wrapped: false } : row
    return {
      isWrapped: wrapped,
      length: text.length,
      getCell: (x: number) => {
        const chars = text[x]
        return chars === undefined ? undefined : { getChars: () => chars, getWidth: () => 1 }
      }
    }
  })
  return { getLine: (y) => lines[y] }
}

function setup(buffer: BufferReader, enabled = true) {
  return { buffer: () => buffer, enabled: () => enabled, open: vi.fn() }
}

describe('Verweise als sichtbarer Text', () => {
  it('unterstreicht zwei Verweise einer Zeile, jeder öffnet sein eigenes Ziel', () => {
    const links = setup(bufferOf('A minimap://interaction/nav-1 B minimap://interaction/stil.'))
    const found = internalLinksAt(links, 1)
    expect(found.map((link) => [link.text, link.range])).toEqual([
      ['minimap://interaction/nav-1', { start: { x: 3, y: 1 }, end: { x: 29, y: 1 } }],
      ['minimap://interaction/stil', { start: { x: 33, y: 1 }, end: { x: 58, y: 1 } }]
    ])
    found[1]!.activate({} as MouseEvent, found[1]!.text)
    found[0]!.activate({} as MouseEvent, found[0]!.text)
    expect(links.open.mock.calls).toEqual([['minimap://interaction/stil'], ['minimap://interaction/nav-1']])
  })

  it('findet einen Verweis über einen Umbruch hinweg, von beiden Zeilen aus', () => {
    const buffer = bufferOf('x minimap://inter', { text: 'action/abc y', wrapped: true })
    const range = { start: { x: 3, y: 1 }, end: { x: 10, y: 2 } }
    expect(internalLinksAt(setup(buffer), 1).map((link) => link.range)).toEqual([range])
    expect(internalLinksAt(setup(buffer), 2).map((link) => link.range)).toEqual([range])
  })

  it('bietet nichts, solange Verweise nicht gelten, und nichts für andere Adressen', () => {
    expect(internalLinksAt(setup(bufferOf('minimap://interaction/a'), false), 1)).toEqual([])
    expect(internalLinksAt(setup(bufferOf('https://example.com minimap://session/a')), 1)).toEqual([])
  })

  it('meldet dem Terminal keine Links, wenn die Zeile keine hat', () => {
    const callback = vi.fn()
    internalLinkProvider(setup(bufferOf('nichts'))).provideLinks(1, callback)
    expect(callback).toHaveBeenCalledWith(undefined)
  })
})
