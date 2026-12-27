import { describe, expect, it } from 'vitest'
import { firstLineOf, suggestBlockReason } from '@src/renderer/src/git-bar/commit-suggest-rules'

describe('commit-suggest-rules (git-integration/07)', () => {
  it('erlaubt den Vorschlag nur mit vorgemerkten Dateien und verfügbarem claude', () => {
    expect(
      suggestBlockReason({ staged: 2, claudeBlock: undefined, commitBusy: false, suggesting: false })
    ).toBeUndefined()
  })

  it('nennt fehlendes oder noch geprüftes claude zuerst', () => {
    expect(
      suggestBlockReason({ staged: 0, claudeBlock: 'claudeUnavailable', commitBusy: false, suggesting: false })
    ).toBe('claude-unavailable')
    expect(suggestBlockReason({ staged: 2, claudeBlock: 'claudePending', commitBusy: false, suggesting: false })).toBe(
      'claude-pending'
    )
  })

  it('meldet fehlende vorgemerkte Dateien und laufende Git-Aktion', () => {
    expect(suggestBlockReason({ staged: 0, claudeBlock: undefined, commitBusy: false, suggesting: false })).toBe(
      'no-staged'
    )
    expect(suggestBlockReason({ staged: 1, claudeBlock: undefined, commitBusy: true, suggesting: false })).toBe('busy')
  })

  it('bleibt aktiv zum Abbrechen, solange ein Vorschlag läuft', () => {
    expect(
      suggestBlockReason({ staged: 0, claudeBlock: 'claudeUnavailable', commitBusy: true, suggesting: true })
    ).toBeUndefined()
  })

  it('liest die erste nicht leere Zeile einer vorhandenen Nachricht', () => {
    expect(firstLineOf('\n  Erste Zeile  \nZweite Zeile')).toBe('Erste Zeile')
    expect(firstLineOf('   \r\n')).toBe('')
  })
})
