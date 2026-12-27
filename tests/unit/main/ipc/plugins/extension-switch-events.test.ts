import { jsonSettings } from '@src/main/adapters/app-data/settings'
/**
 * `extension.enabled`, `extension.disabled` (erweiterungen/20, Q29) und `extension.reloaded` (architecture/135): Schalter
 * der Liste, Aufsicht des Hosts und `reload_extension`.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createSettings } from '@src/main/settings'
import { createExtensionSwitchEvents } from '@src/main/ipc/plugins/extension-switch-events'
import { fakeAppData } from '@tests/fakes/app-data'
import { switchesOff } from '@tests/support/switched-plugins'
import { expectEvent, expectNoEvent, recordingEvents } from '@tests/fakes/event-sink'

const log = { error: vi.fn(), info: vi.fn() }
const environment = absolutePath('/env')

function setup(disabled: string[] = []) {
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  settings.set('pluginSwitches', switchesOff(disabled))
  const events = recordingEvents()
  const switchEvents = createExtensionSwitchEvents({
    events,
    settings,
    isCore: (id) => id === 'system-monitor' || id === 'git',
    environmentOf: (key) => (key === 'zaehler.f1' ? environment : undefined)
  })
  return { settings, events, switchEvents }
}

describe('Ereignisse des Schalters der Erweiterungen', () => {
  it('der Stand beim Start meldet nichts; Aus und An in der Liste melden je ein Ereignis mit Art', () => {
    const { settings, events } = setup(['zaehler'])

    settings.set('pluginSwitches', { zaehler: 'off', 'system-monitor': 'off' })
    settings.set('pluginSwitches', { 'system-monitor': 'off' })

    expect(events.names()).toEqual(['extension.disabled', 'extension.enabled'])
    // Ausgeschaltet gilt überall: ohne Feld `environment`.
    const [off] = expectEvent(events, 'extension.disabled', { extension: 'system-monitor' })
    expect(off?.payload).toEqual({ extension: 'system-monitor', kind: 'core', reason: 'switched-off' })
    expectEvent(events, 'extension.enabled', { extension: 'zaehler', kind: 'user' })
  })

  it('ein gespeichertes „aus“ einer festen meldet nichts (architecture/130)', () => {
    const { settings, events } = setup()
    settings.set('pluginSwitches', { git: 'off' })
    settings.set('pluginSwitches', {})
    expect(events.names()).toEqual([])
  })

  it('ein Setzen ohne Änderung und andere Einstellungen melden nichts; eine ungültige ID fällt weg', () => {
    const { settings, events } = setup(['zaehler'])

    settings.set('pluginSwitches', { zaehler: 'off' })
    settings.set('autoSave', true)
    settings.set('pluginSwitches', { zaehler: 'off', 'Kein Name': 'off' })

    expectNoEvent(events, 'extension.disabled')
    expectNoEvent(events, 'extension.enabled')
    expect(events.names()).toEqual([])
  })

  it('schaltet die Aufsicht nach Fehlschlägen ab, kommt extension.disabled mit Grund und Ordner der Instanz', () => {
    const { switchEvents, events } = setup()

    switchEvents.failed('zaehler.f1', 'crashed')
    switchEvents.failed('anderer', 'too-slow')

    expect(events.names()).toEqual(['extension.disabled', 'extension.disabled'])
    expectEvent(events, 'extension.disabled', { extension: 'zaehler', kind: 'user', reason: 'crashed', environment })
    // Ohne Ordner der Instanz fehlt das Feld ganz.
    const [anderer] = expectEvent(events, 'extension.disabled', { extension: 'anderer' })
    expect(anderer?.payload).toEqual({ extension: 'anderer', kind: 'user', reason: 'too-slow' })
  })

  it('lädt ein Agent eine Erweiterung neu, kommt extension.reloaded; eine ungültige ID meldet nichts (architecture/135)', () => {
    const { switchEvents, events } = setup()

    switchEvents.reloaded('zaehler')
    switchEvents.reloaded('Kein Name')

    expect(events.names()).toEqual(['extension.reloaded'])
    const [reloaded] = expectEvent(events, 'extension.reloaded', { extension: 'zaehler' })
    expect(reloaded?.payload).toEqual({ extension: 'zaehler', kind: 'user' })
  })

  it('nach dispose meldet der Schalter nichts mehr', () => {
    const { settings, switchEvents, events } = setup()
    switchEvents.dispose()
    settings.set('pluginSwitches', { zaehler: 'off' })
    expectNoEvent(events, 'extension.disabled')
    expect(events.names()).toEqual([])
  })
})
