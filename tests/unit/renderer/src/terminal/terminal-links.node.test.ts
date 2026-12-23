import { describe, expect, it } from 'vitest'
import {
  linkActivation,
  linkKindOf,
  linkNamesTarget,
  linkTipAt,
  textInRange
} from '@src/renderer/src/terminal/terminal-links'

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

  it('unterscheidet Web-Links, Dateien und andere Adressen (terminal/59)', () => {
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

describe('Klick und Maus auf einem Link des Programms (OSC 8, infrastructure/27)', () => {
  const never = (): string => {
    throw new Error('Text gelesen')
  }

  it('öffnet eine Datei in der App, ohne den Text zu lesen', () => {
    expect(linkActivation('file:///repo/a.md', never)).toEqual({ kind: 'file' })
  })

  it('öffnet einen Web-Link, dessen Text sein Ziel nennt; nennt er ein anderes, fragt es mit dem Text', () => {
    expect(linkActivation('https://example.com/hilfe', () => 'example.com/hilfe')).toEqual({ kind: 'open' })
    expect(linkActivation('https://evil.example.net/x', () => 'docs.example.com')).toEqual({
      kind: 'ask',
      text: 'docs.example.com'
    })
  })

  it('tut bei mailto: und anderen Adressen nichts', () => {
    expect(linkActivation('mailto:jemand@example.com', never)).toEqual({ kind: 'none' })
    expect(linkActivation('ssh://host', never)).toEqual({ kind: 'none' })
  })

  it('zeigt das Ziel an der Maus nur für Web-Links', () => {
    expect(linkTipAt('https://example.com', 4, 5)).toEqual({ uri: 'https://example.com', x: 4, y: 5 })
    expect(linkTipAt('file:///repo/a.md', 4, 5)).toBeUndefined()
    expect(linkTipAt('mailto:jemand@example.com', 4, 5)).toBeUndefined()
  })
})

describe('interner Verweis auf eine Interaktion (agent-driven-interactions/34)', () => {
  const never = (): string => {
    throw new Error('Text gelesen')
  }

  it('ist weder Web noch Datei und geht nie in den Browser', () => {
    expect(['minimap://interaction/a', 'MINIMAP://interaction/b', 'minimap://irgendwas'].map(linkKindOf)).toEqual([
      'internal',
      'internal',
      'internal'
    ])
    expect(linkKindOf('minimap-interaction://package/a')).toBe('other')
    expect(linkActivation('minimap://interaction/a', never)).toEqual({ kind: 'internal' })
  })

  it('zeigt kein Ziel an der Maus', () => {
    expect(linkTipAt('minimap://interaction/a', 4, 5)).toBeUndefined()
  })
})
