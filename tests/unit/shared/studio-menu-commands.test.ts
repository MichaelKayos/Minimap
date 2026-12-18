import { describe, expect, it } from 'vitest'
import { menuEntries } from '@src/shared/commands'
import { de } from '@src/shared/i18n/de'
import { studioMenuCommands } from '@src/shared/studio-menu-commands'

describe('Menü eines Prototyps im Reiter „Studio“', () => {
  it('bietet Öffnen, Session, Neue Session und Entfernen', () => {
    const entries = menuEntries(studioMenuCommands, de, { editable: true, hasSession: false }, 'win32')
    expect(entries.map(({ label }) => label)).toEqual(['Öffnen', 'Session zuordnen …', 'Neue Session …', 'Entfernen'])
    expect(entries.at(-1)).toMatchObject({ separated: true, danger: true, enabled: true })
  })

  it('heißt mit Session „Session wechseln …“', () => {
    const entries = menuEntries(studioMenuCommands, de, { editable: true, hasSession: true }, 'win32')
    expect(entries[1]?.label).toBe('Session wechseln …')
  })

  it('sperrt Ändern und Löschen bei einer neueren Fassung, mit dem Wort dazu', () => {
    const entries = menuEntries(studioMenuCommands, de, { editable: false, hasSession: false }, 'win32')
    expect(entries.map(({ enabled }) => enabled)).toEqual([true, false, false, false])
    expect(entries.at(-1)?.reason).toBe('Mit neuerer Version gespeichert')
  })
})
