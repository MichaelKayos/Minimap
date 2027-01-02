import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { settings } from '@src/shared/contract/settings'
import { isWindowKey, SETTING_KEYS, settingDefaults } from '@src/shared/settings'

describe('Vertrag der Einstellungen (app-rahmen/50)', () => {
  it('nimmt für jeden Schlüssel der Liste seine Vorgabe an, außer den Schlüsseln mit eigenem Weg', () => {
    const defaults = settingDefaults()
    for (const key of SETTING_KEYS.filter(isWindowKey)) {
      expect.soft(v.is(settings.set.input, { key, value: defaults[key] }), key).toBe(true)
    }
  })

  it('meldet Schalter an alle Fenster, nimmt aber keine ganze Schalterliste entgegen', () => {
    const change = { key: 'pluginSwitches', value: { monitor: 'off' } }
    expect(v.is(settings.set.input, change)).toBe(false)
    expect(v.is(settings.changed.value, change)).toBe(true)
  })

  it('Zugriff setzt dieser Kanal nie, die Meldung darüber geht weiter an alle Fenster (agenten-zugriff/44)', () => {
    for (const value of [{}, { '/u': { 'client:a': 'control' } }]) {
      expect(v.is(settings.set.input, { key: 'agentApiAccess', value })).toBe(false)
      expect(v.is(settings.changed.value, { key: 'agentApiAccess', value })).toBe(true)
    }
  })

  it('lässt Variablen der MCP-Server nur herein, nie hinaus (app-rahmen/133)', () => {
    const list = (value: unknown) => [{ name: 'a', transport: { type: 'stdio', command: 'x', args: [], env: { KEY: value } } }] // prettier-ignore
    const ref = { secret: '0b0e7a3c-6f0e-4d0b-9f43-2f6f1c1f0a11' }
    expect(SETTING_KEYS.filter((key) => !isWindowKey(key)).sort()).toEqual([
      'agentApiAccess',
      'ollamaFolderMcpServers',
      'ollamaMcpServers',
      'pluginSwitches'
    ])
    expect(v.is(settings.set.input, { key: 'ollamaMcpServers', value: list(ref) })).toBe(false)
    const [plain, kept] = [list('geheim')[0], list(ref)[0]]
    expect(v.is(settings.saveServers.input, { all: { set: plain }, folder: { set: kept, replaces: 'x' } })).toBe(true)
    expect(v.is(settings.saveServers.input, { all: { remove: 'x' } })).toBe(true)
    expect(v.is(settings.saveServers.input, { all: list(ref) })).toBe(false)
    // Was von einem halben Verschieben schon steht, geht nur mit Verweis hinaus.
    expect(v.is(settings.saveServers.output, { reason: 'failed', written: kept })).toBe(true)
    expect(v.is(settings.saveServers.output, { reason: 'failed', written: plain })).toBe(false)
    expect(v.is(settings.changed.value, { key: 'ollamaMcpServers', value: list(ref) })).toBe(true)
    expect(v.is(settings.changed.value, { key: 'ollamaMcpServers', value: list('geheim') })).toBe(false)
    expect(v.is(settings.all.output, { ...settingDefaults(), ollamaFolderMcpServers: { '/a': list('geheim') } })).toBe(false) // prettier-ignore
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
