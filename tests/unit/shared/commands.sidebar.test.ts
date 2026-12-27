import { describe, expect, it } from 'vitest'
import { menuEntries, sessionMenuCommands, type SessionMenuState } from '@src/shared/commands'
import { messagesFor } from '@src/shared/i18n'

const de = messagesFor('de')
const session = (fields: Partial<SessionMenuState> = {}): SessionMenuState => ({
  place: 'tree',
  openable: true,
  canOpenBeside: true,
  renameBlocked: undefined,
  ended: false,
  resuming: false,
  startBlocked: undefined,
  stop: {},
  stopping: false,
  ticket: false,
  linked: false,
  linkable: false,
  ...fields
})

describe('Menü einer Session mit Platz in der rechten Seitenleiste (testing/44)', () => {
  it('nennt „In rechte Seitenleiste verschieben“ nach „Daneben öffnen“', () => {
    expect(
      menuEntries(sessionMenuCommands, de, session({ canMoveToSidebar: true }), 'win32').map(({ label }) => label)
    ).toEqual([
      'Öffnen',
      'In neuem Tab öffnen',
      'Daneben öffnen',
      'In rechte Seitenleiste verschieben',
      'Umbenennen …',
      'Session beenden',
      'Archivieren'
    ])
  })
})
