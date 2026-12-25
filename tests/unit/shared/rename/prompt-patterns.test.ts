import { describe, expect, it } from 'vitest'
import { promptReaderOf } from '@src/shared/rename/prompt-screen'
import { patterns, screenWith } from './invented-prompt.testutil'

describe('promptReaderOf', () => {
  it('nimmt für jedes Konto von Claude und für eine Session ohne Angabe die Daten von Claude Code', () => {
    const line = '─'.repeat(30)
    const screen = { rows: [line, '❯', line].map((text) => ({ text, solid: text })), cursorRow: 1, cursorColumn: 2 }
    for (const instance of [undefined, 'claude', 'claude:2f0c7f0e-6c1e-4b59-9d6f-0d9f5b1f2a11'])
      expect(promptReaderOf(instance)?.showsEmptyPrompt(screen, undefined)).toBe(true)
  })

  it.each(['unbekannt', 'constructor', ''])('kennt die Eingabe von „%s“ nicht', (id) => {
    expect(promptReaderOf(id)).toBeUndefined()
  })

  it('liest die Anfänge von Befehlen aus den Daten: für Claude Code !, / und #', () => {
    const claude = promptReaderOf('claude')!
    for (const text of ['!ls', '/exit', '# Notiz', ' \n/exit']) expect(claude.readsAsCommand(text)).toBe(true)
    for (const text of ['Weiter', ':q', 'a/b']) expect(claude.readsAsCommand(text)).toBe(false)
    const reader = promptReaderOf('eigen', patterns)!
    expect(reader.readsAsCommand(':q')).toBe(true)
    expect(reader.readsAsCommand('/exit')).toBe(false)
  })
})

describe('Ein Anbieter nur aus Daten', () => {
  const reader = promptReaderOf('eigen', patterns)!

  it('wird an leerer Eingabe und eingefügtem Auftrag erkannt, die Eingabe von Claude Code nicht', () => {
    expect(reader.showsEmptyPrompt(screenWith(''), 'egal')).toBe(true)
    expect(reader.showsEmptyInput(screenWith('Entwurf'))).toBe(false)
    expect(reader.holdsCommand(screenWith('Prüfen'), 'Prüfen', undefined)).toBe(true)
    expect(reader.holdsCommand(screenWith('Prüfen und mehr'), 'Prüfen', undefined)).toBe(false)
    expect(promptReaderOf('claude')!.showsEmptyInput(screenWith(''))).toBe(false)
  })
})
