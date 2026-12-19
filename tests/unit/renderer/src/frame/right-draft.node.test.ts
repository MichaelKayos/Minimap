import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { hasRightDraft, rightToggle } from '@src/renderer/src/frame/right-draft'

const chat = (text = '', quote = '', attachments: unknown[] = []) => ({ text, quote, attachments })

describe('Schalter der rechten Seitenleiste mit Entwurf (M15, D53)', () => {
  it('ein Entwurf ist Text, Zitat oder Anhang im Chat der Leiste oder eine Rückmeldung des Studios', () => {
    expect(hasRightDraft({})).toBe(false)
    expect(hasRightDraft({ chat: chat('  ') })).toBe(false)
    expect(hasRightDraft({ chat: chat('Hallo') })).toBe(true)
    expect(hasRightDraft({ chat: chat('', '> Zitat') })).toBe(true)
    expect(hasRightDraft({ chat: chat('', '', [{}]) })).toBe(true)
    expect(hasRightDraft({ studio: ' ' })).toBe(false)
    expect(hasRightDraft({ studio: 'Abstand prüfen' })).toBe(true)
  })

  it('bei geschlossener Leiste mit Entwurf: Wort sichtbar und im zugänglichen Namen, auf Deutsch und Englisch', () => {
    expect(rightToggle(false, true, de.sidebar)).toEqual({
      label: 'Rechte Seitenleiste · Entwurf vorhanden',
      word: 'Entwurf'
    })
    expect(rightToggle(false, true, en.sidebar)).toEqual({ label: 'Right sidebar · draft present', word: 'Draft' })
  })

  it('offene Leiste oder kein Entwurf: der bisherige Name ohne Wort', () => {
    expect(rightToggle(true, true, de.sidebar)).toEqual({ label: 'Rechte Seitenleiste', word: undefined })
    expect(rightToggle(false, false, de.sidebar)).toEqual({ label: 'Rechte Seitenleiste', word: undefined })
  })
})
