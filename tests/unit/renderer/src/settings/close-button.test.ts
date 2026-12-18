import { describe, expect, it } from 'vitest'
import { shownCloseButton } from '@src/renderer/src/settings/close-button'

describe('Knopf Schließen, wie er gilt (ADR 0025, app-rahmen/81)', () => {
  it('mit Tray die gespeicherte Wahl, ohne Tray immer „Beenden“', () => {
    expect(shownCloseButton('tray', true)).toBe('tray')
    expect(shownCloseButton('quit', true)).toBe('quit')
    expect(shownCloseButton('tray', false)).toBe('quit')
    expect(shownCloseButton('quit', false)).toBe('quit')
  })
})
