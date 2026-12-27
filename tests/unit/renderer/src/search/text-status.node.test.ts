import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { textStatus } from '@src/renderer/src/search/text-status'
import type { SearchGroup } from '@src/renderer/src/search/app-search'

const hit = (id: string) => ({ id, source: 'text' as const, parts: [], icon: 'file' as const })
const head = (key: string) => ({ key, parts: [], icon: 'file' as const })
const groups: SearchGroup[] = [
  { id: 'in-0', head: head('a.ts'), hits: [hit('a'), hit('b')] },
  { id: 'in-1', head: head('b.ts'), hits: [hit('c')] }
]

describe('Zustand des Reiters „Text“ (suche/06)', () => {
  it('sagt unter zwei Zeichen nichts, dann Fehler vor „läuft“, „nichts“ oder die Zahlen', () => {
    expect(textStatus({ query: 's', busy: true, failed: 'rg-missing', groups })).toEqual({ kind: 'short' })
    expect(textStatus({ query: 'su', busy: true, failed: 'rg-missing', groups })).toEqual({
      kind: 'failed',
      reason: 'rg-missing'
    })
    expect(textStatus({ query: 'su', busy: true, failed: undefined, groups })).toEqual({ kind: 'busy' })
    expect(textStatus({ query: 'su', busy: false, failed: undefined, groups: [] })).toEqual({ kind: 'none' })
    expect(textStatus({ query: 'su', busy: false, failed: undefined, groups })).toEqual({
      kind: 'found',
      lines: 3,
      files: 2,
      chats: 0,
      more: false
    })
  })

  it('sagt „500+“, wenn ripgrep an der Grenze aufhörte', () => {
    expect(textStatus({ query: 'su', busy: false, failed: undefined, truncated: true, groups })).toMatchObject({
      kind: 'found',
      lines: 3,
      more: true
    })
    const de = messagesFor('de').search
    const en = messagesFor('en').search
    expect(de.textFound(500, 100, 0, true)).toBe('500+ Fundstellen in 100 Dateien')
    expect(de.textFound(502, 99, 1, true)).toBe('502+ Fundstellen in 99 Dateien und 1 Chat')
    expect(en.textFound(500, 1, 0, true)).toBe('500+ matches in 1 file')
  })

  it('zählt Chats getrennt von Dateien (suche/08); ein Ausfall von ripgrep bleibt ein Fehler', () => {
    const chat = (id: string) => ({ id, source: 'chat-text' as const, parts: [], icon: 'chat' as const })
    const mixed: SearchGroup[] = [{ id: 'in-0', head: head('chat:x'), hits: [chat('x'), chat('y')] }, ...groups]
    expect(textStatus({ query: 'su', busy: false, failed: undefined, groups: mixed })).toEqual({
      kind: 'found',
      lines: 5,
      files: 2,
      chats: 1,
      more: false
    })
    expect(textStatus({ query: 'su', busy: false, failed: 'failed', groups: mixed })).toEqual({
      kind: 'failed',
      reason: 'failed'
    })
  })

  it('nennt Dateien und Chats, ohne Dateien nur die Chats', () => {
    const de = messagesFor('de').search
    const en = messagesFor('en').search
    expect(de.textFound(2, 2)).toBe('2 Fundstellen in 2 Dateien')
    expect(de.textFound(3, 2, 1)).toBe('3 Fundstellen in 2 Dateien und 1 Chat')
    expect(de.textFound(1, 0, 1)).toBe('1 Fundstelle in 1 Chat')
    expect(en.textFound(4, 1, 2)).toBe('4 matches in 1 file and 2 chats')
    expect(en.textFound(2, 0, 2)).toBe('2 matches in 2 chats')
  })
})
