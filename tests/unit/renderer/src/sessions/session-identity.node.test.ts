import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import {
  matchesSession,
  providerIcon,
  providerLabel,
  providerName,
  providerShortName,
  sortedSessions
} from '@src/renderer/src/sessions/session-identity'

const words = messagesFor('de').providerSettings
const a = { status: 'running' } as const
const b = { kind: 'native', providerId: 'codex', accountNumber: 2, status: 'free' } as const
const c = { kind: 'native', providerId: 'codex', accountNumber: 1, status: 'ended' } as const
describe('Anbieter und Art im gemischten Bestand', () => {
  it('hält die Reihenfolge ohne Gruppierung und sortiert innerhalb einer Gruppe stabil', () => {
    const rows = [b, a, c]
    expect(sortedSessions(rows, 'default', (row) => row)).toEqual(rows)
    expect(sortedSessions(rows, 'provider', (row) => row)).toEqual([a, b, c])
    expect(sortedSessions(rows, 'status', (row) => row)).toEqual([b, a, c])
    expect(rows).toEqual([b, a, c])
  })
  it('trennt Anbieter, Konto, Art und unbekannten Status', () => {
    expect(providerLabel(a, words)).toBe(words.background)
    expect(providerLabel(b, words)).toBe(words.chat)
    expect(matchesSession(b, { provider: 'codex', kind: 'native', account: 2, status: ['free'] })).toBe(true)
    expect(matchesSession(c, { account: 2 })).toBe(false)
    expect(matchesSession(a, { provider: 'codex' })).toBe(false)
    expect(matchesSession({}, { status: ['unknown'] })).toBe(true)
    expect(matchesSession(b, { kind: 'terminal' })).toBe(false)
  })
  it('nennt Gemini als „Gemini“ und liefert kurze Namen sowie kompakte Symbole', () => {
    expect(providerName('gemini', words)).toBe('Gemini')
    expect(providerShortName('claude', words)).toBe('Claude')
    expect(providerShortName('gemini', words)).toBe('Gemini')
    expect(providerShortName('codex', words)).toBe('Codex')
    expect(providerIcon('claude')).toEqual({ glyph: 'C', tone: 'claude' })
    expect(providerIcon('gemini')).toEqual({ glyph: '✦', tone: 'gemini' })
    expect(providerIcon('codex')).toEqual({ glyph: 'Co', tone: 'other' })
  })
  it('nennt Ollama „Ollama“ mit neutralem Symbol statt Logo (G9)', () => {
    expect(providerName('ollama', words)).toBe('Ollama')
    expect(providerShortName('ollama', words)).toBe('Ollama')
    expect(providerIcon('ollama')).toEqual({ glyph: '◎', tone: 'other' })
    expect(providerLabel({ kind: 'native', providerId: 'ollama' }, words)).toBe('Ollama · Chat')
  })
})
