import { describe, expect, it } from 'vitest'
import { menuEntries } from '@src/shared/commands'
import { de } from '@src/shared/i18n/de'
import { designSystemAddCommands, designSystemMenuCommands, studioMenuCommands } from '@src/shared/studio/menu-commands'

describe('Menü eines Prototyps im Reiter „Studio“', () => {
  it('bietet Öffnen, Session, Neue Session, Designsystem wählen und Entfernen (D6a)', () => {
    const entries = menuEntries(studioMenuCommands, de, { editable: true, hasSession: false }, 'win32')
    expect(entries.map(({ label }) => label)).toEqual([
      'Öffnen',
      'Session zuordnen …',
      'Neue Session …',
      'Designsystem wählen …',
      'Entfernen'
    ])
    expect(entries.at(-1)).toMatchObject({ separated: true, danger: true, enabled: true })
  })

  it('heißt mit Session „Session wechseln …“', () => {
    const entries = menuEntries(studioMenuCommands, de, { editable: true, hasSession: true }, 'win32')
    expect(entries[1]?.label).toBe('Session wechseln …')
  })

  it('sperrt Ändern und Löschen bei einer neueren Fassung, mit dem Wort dazu', () => {
    const entries = menuEntries(studioMenuCommands, de, { editable: false, hasSession: false }, 'win32')
    expect(entries.map(({ enabled }) => enabled)).toEqual([true, false, false, false, false])
    expect(entries.at(-1)?.reason).toBe('Mit neuerer Version gespeichert')
  })

  it('bietet „Zur Entscheidung stellen …“ nur mit laufenden Entscheidungen und Dateiquelle, wählbar mit Session', () => {
    const labels = (state: { editable: boolean; hasSession: boolean; offer?: boolean }) =>
      menuEntries(studioMenuCommands, de, state, 'win32').map(({ label, enabled }) => `${label}:${enabled}`)
    expect(labels({ editable: true, hasSession: true })).not.toContain('Zur Entscheidung stellen …:true')
    expect(labels({ editable: true, hasSession: true, offer: true })).toContain('Zur Entscheidung stellen …:true')
    expect(labels({ editable: true, hasSession: false, offer: true })).toContain('Zur Entscheidung stellen …:false')
  })
})

describe('Menü eines Designsystems (design-systems/05, D14, D15)', () => {
  it('bietet Öffnen, Standard, Duplizieren und Löschen', () => {
    const entries = menuEntries(designSystemMenuCommands, de, { isDefault: false, canOpen: true }, 'win32')
    expect(entries.map(({ label }) => label)).toEqual([
      'Öffnen',
      'Standard für neue Prototypen',
      'Duplizieren …',
      'Löschen …'
    ])
    expect(entries.every(({ enabled }) => enabled)).toBe(true)
    expect(entries.at(-1)).toMatchObject({ separated: true, danger: true })
  })

  it('sperrt am Standard „Standard für neue Prototypen“ und Löschen, Löschen mit Grund', () => {
    const entries = menuEntries(designSystemMenuCommands, de, { isDefault: true, canOpen: true }, 'win32')
    expect(entries.map(({ enabled }) => enabled)).toEqual([true, false, true, false])
    expect(entries.at(-1)?.reason).toBe('Erst ein anderes Designsystem als Standard setzen')
  })

  it('das Plus: drei Wege und Duplizieren hinter einem Strich, ohne Designsystem gesperrt', () => {
    const entries = menuEntries(designSystemAddCommands, de, { hasSystems: false }, 'win32')
    expect(entries.map(({ label }) => label)).toEqual([
      'Aus Beschreibung …',
      'Aus dem Projekt ableiten …',
      'DESIGN.md importieren …',
      'Duplizieren …'
    ])
    expect(entries.at(-1)).toMatchObject({ separated: true, enabled: false })
  })
})
