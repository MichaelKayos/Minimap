import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { AccountReason, AccountState } from '@src/shared/accounts/account'
import { fieldOf, quotaText, stateWord, suggestedFolder } from '@src/renderer/src/settings/accounts'

const { accounts: words, providerSettings } = messagesFor('de')

describe('Kontozustand als Wort (mehrere-konten/06)', () => {
  const now = new Date(2026, 8, 25, 12).getTime()
  const word = (state?: AccountState) => stateWord(words, state, now)

  it('steht für jeden Zustand und fehlt, solange ihn niemand gelesen hat', () => {
    expect(word()).toBe('')
    expect(word({ kind: 'signed-in' })).toBe('angemeldet')
    expect(word({ kind: 'signed-out' })).toBe('abgemeldet')
    expect(word({ kind: 'unreachable' })).toBe('nicht erreichbar')
    expect(word({ kind: 'duplicate', name: 'Arbeit' })).toBe('gleiches Konto wie „Arbeit“')
  })

  it('nennt das Ende des Limits, an einem anderen Tag mit Datum', () => {
    expect(word({ kind: 'limited' })).toBe('Limit erreicht')
    expect(word({ kind: 'limited', until: new Date(2026, 8, 25, 17, 5).getTime() })).toBe('Limit bis 17:05')
    expect(word({ kind: 'limited', until: new Date(2026, 8, 28, 9, 0).getTime() })).toMatch(/^Limit bis 28\..*09:00$/)
  })
})

it('schreibt jedes Kontingentfenster einzeln, mit seiner Modellgruppe und ohne Summe', () => {
  const text = quotaText(
    providerSettings.quotaPanel,
    [
      { minutes: 300, used: 42, resetsAt: 1, reportedAt: 1 },
      { minutes: 10080, used: 18, resetsAt: 1, reportedAt: 1, group: 'Opus' }
    ],
    'de-DE'
  )
  expect(text.replaceAll('\u00a0', ' ')).toBe('5 Stunden 42 % · Opus Wöchentlich 18 %')
  expect(quotaText(providerSettings.quotaPanel, [], 'de-DE')).toBe('')
})

it.each([
  ['Arbeit', '~/.claude-arbeit'],
  ['  Kunde Müller & Co. ', '~/.claude-kunde-müller-co'],
  ['../x', '~/.claude-x'],
  ['', ''],
  ['…', '']
])('schlägt für „%s“ den Ordner „%s“ vor (Q2)', (name, folder) => expect(suggestedFolder(name)).toBe(folder))

it('ordnet jeden Grund seinem Feld zu', () => {
  const at = (field: string) =>
    (Object.keys(words.reasons) as AccountReason[]).filter((reason) => fieldOf(reason) === field)
  expect(at('name')).toEqual(['invalid-name', 'duplicate-name'])
  expect(at('folder')).toEqual([
    'folder-not-absolute',
    'folder-missing',
    'not-a-folder',
    'folder-failed',
    'duplicate-folder'
  ])
  expect(at('form')).toContain('unsaved')
})
