import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { settings } from '@src/shared/contract/settings'
import { SETTING_KEYS, settingDefaults } from '@src/shared/settings'

describe('Vertrag der Einstellungen (app-rahmen/50)', () => {
  it('nimmt für jeden Schlüssel der Liste seine Vorgabe an', () => {
    const defaults = settingDefaults()
    for (const key of SETTING_KEYS) {
      expect.soft(v.is(settings.set.input, { key, value: defaults[key] }), key).toBe(true)
    }
  })

  it('prüft den Wert nach dem Schema seines Schlüssels', () => {
    expect(v.is(settings.set.input, { key: 'sidebarWidth', value: 300 })).toBe(true)
    expect(v.is(settings.set.input, { key: 'sidebarWidth', value: 9000 })).toBe(false)
    expect(v.is(settings.set.input, { key: 'workflowLayout', value: true })).toBe(false)
    expect(v.is(settings.set.input, { key: 'unbekannt', value: true })).toBe(false)
    expect(v.is(settings.set.input, { key: 'sidebarTabs', value: { '': 'sessions' } })).toBe(false)
    expect(v.is(settings.set.input, { key: 'defaultProvider', value: 'claude' })).toBe(true)
    expect(v.is(settings.set.input, { key: 'defaultProvider', value: 'gemini' })).toBe(true)
    expect(v.is(settings.set.input, { key: 'defaultProvider', value: 'unbekannt' })).toBe(false)
  })

  it('gibt weitere Felder nicht an den Handler weiter (docs/adr/0014, kein v.strictObject)', () => {
    expect(
      v.parse(settings.set.input, { key: 'backlogCollapsed', value: { 'C:/a': ['epics'] }, window: 1 })
    ).toStrictEqual({ key: 'backlogCollapsed', value: { 'C:/a': ['epics'] } })
  })
})
