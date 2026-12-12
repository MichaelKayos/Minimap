import { describe, expect, it } from 'vitest'
import { sessionTitle } from '../../../src/shared/session-title'

describe('Name einer Session in der Oberfläche (L3, U17)', () => {
  it('nimmt den Titel', () => {
    expect(sessionTitle({ title: 'Startseite entwerfen' }, 'Unbenannte Session')).toBe('Startseite entwerfen')
  })

  it('heißt ohne Titel „Unbenannte Session“, mit den ersten Wörtern der frühesten bekannten Nachricht', () => {
    expect(sessionTitle(undefined, 'Unbenannte Session')).toBe('Unbenannte Session')
    expect(sessionTitle({ title: '  ' }, 'Unbenannte Session')).toBe('Unbenannte Session')
    expect(
      sessionTitle(
        { recentMessages: ['Bitte  prüf\ndie Tests', 'Später'], lastMessage: 'Später' },
        'Unbenannte Session'
      )
    ).toBe('Unbenannte Session: Bitte prüf die Tests')
    expect(sessionTitle({ lastMessage: 'eins zwei drei vier fünf sechs sieben acht' }, 'Untitled session')).toBe(
      'Untitled session: eins zwei drei vier fünf sechs …'
    )
  })

  it('kürzt sehr lange Wörter', () => {
    expect(sessionTitle({ lastMessage: 'x'.repeat(80) }, 'Unbenannte Session')).toBe(
      `Unbenannte Session: ${'x'.repeat(40)}…`
    )
  })
})
