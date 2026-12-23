import { describe, expect, it } from 'vitest'
import { accessStatusOf } from '@src/renderer/src/interactions/access-status'

const state = { choice: 'default', globalDefault: false, active: false, source: 'default', available: true } as const
const free = { disabled: false, limited: false }

describe('Status der Aktivierung in „Dieser Ordner“ (Ticket 10)', () => {
  it('zeigt aktiv oder inaktiv als Wort, solange der Server unterstützt ist', () => {
    expect(accessStatusOf({ ...state, active: true }, 'unconfirmed', false)).toEqual({ word: 'active', ...free })
    expect(accessStatusOf(state, 'confirmed', false)).toEqual({ word: 'inactive', ...free })
  })

  it('ohne Server in diesem Build: nicht unterstützt und gesperrt', () => {
    expect(accessStatusOf({ ...state, available: false }, 'confirmed', false)).toEqual({
      word: 'unsupported',
      disabled: true,
      limited: true
    })
  })

  it('ohne Fähigkeit der CLI: nicht unterstützt, nur noch „Aus“ wählbar', () => {
    expect(accessStatusOf({ ...state, active: true }, 'unsupported', false)).toEqual({
      word: 'unsupported',
      disabled: false,
      limited: true
    })
  })

  it('eine nicht gespeicherte Wahl steht als Wort, das Feld bleibt bedienbar', () => {
    expect(accessStatusOf(state, 'confirmed', true)).toEqual({ word: 'unsaved', ...free })
  })

  it('ohne Antwort zur Fähigkeit (CLI nicht geprüft) gilt der Stand des Hauptprozesses', () => {
    expect(accessStatusOf({ ...state, active: true }, undefined, false)).toEqual({ word: 'active', ...free })
  })
})
