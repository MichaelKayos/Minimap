import { describe, expect, it } from 'vitest'
import { linkKindOf, linkNamesTarget, textInRange } from '@src/renderer/src/terminal/terminal-links'

describe('Links im Terminal (A2)', () => {
  it('öffnet direkt, wenn der Text das Ziel ist', () => {
    expect(linkNamesTarget('https://example.com/hilfe', 'https://example.com/hilfe')).toBe(true)
    expect(linkNamesTarget(' example.com/hilfe ', 'https://example.com/hilfe')).toBe(true)
    expect(linkNamesTarget('https://example.com', 'https://example.com/')).toBe(true)
  })

  it('fragt, wenn der Text ein anderes Ziel nennt', () => {
    expect(linkNamesTarget('docs.example.com/hilfe', 'https://evil.example.net/x')).toBe(false)
    expect(linkNamesTarget('Dokumentation', 'https://example.com/hilfe')).toBe(false)
    expect(linkNamesTarget('https://example.com/hilfe', 'https://example.com/hilfe/../anders')).toBe(false)
    expect(linkNamesTarget('', 'https://example.com/')).toBe(false)
  })

  it('liest den Text eines Bereichs, auch über Zeilen', () => {
    const lines = ['Siehe docs.example', '.com/hilfe hier']
    const buffer = {
      getLine: (y: number) =>
        lines[y] === undefined
          ? undefined
          : {
              translateToString: (_trim?: boolean, start = 0, end?: number) => lines[y]!.slice(start, end)
            }
    }
    expect(textInRange(buffer, { start: { x: 7, y: 1 }, end: { x: 18, y: 1 } })).toBe('docs.example')
    expect(textInRange(buffer, { start: { x: 7, y: 1 }, end: { x: 10, y: 2 } })).toBe('docs.example.com/hilfe')
  })

  it('unterscheidet Web-Links, Dateien und andere Adressen (terminal/55)', () => {
    expect(['https://example.com', 'HTTP://example.com/a'].map(linkKindOf)).toEqual(['web', 'web'])
    expect(['file:///C:/app/a.ts', 'FILE://server/x'].map(linkKindOf)).toEqual(['file', 'file'])
    expect(['mailto:a@example.com', 'vscode://file/x', 'http:x', 'kein link'].map(linkKindOf)).toEqual([
      'other',
      'other',
      'other',
      'other'
    ])
  })
})
