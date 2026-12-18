/** `extension.enabled` und `extension.disabled` (erweiterungen/20, Q29): Schalter der Liste und Aufsicht des Hosts. */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createSettings } from '@src/main/settings'
import { createExtensionSwitchEvents } from '@src/main/ipc/plugins/extension-switch-events'
import { fakeAppData } from '@tests/fakes/app-data'
import { recordingEvents } from '@tests/fakes/event-sink'

const log = { error: vi.fn(), info: vi.fn() }
const environment = absolutePath('/env')

function setup(disabled: string[] = []) {
  const settings = createSettings({ appData: fakeAppData(), broadcast: vi.fn(), log })
  settings.set('disabledPlugins', disabled)
  const events = recordingEvents()
  const switchEvents = createExtensionSwitchEvents({
    events,
    settings,
    isCore: (id) => id === 'system-monitor',
    environmentOf: (key) => (key === 'zaehler.f1' ? environment : undefined)
  })
  const seen = () => events.events.map(({ name, payload }) => [name, payload])
  return { settings, events, switchEvents, seen }
}

describe('Ereignisse des Schalters der Erweiterungen', () => {
  it('der Stand beim Start meldet nichts; Aus und An in der Liste melden je ein Ereignis mit Art', () => {
    const { settings, seen } = setup(['zaehler'])

    settings.set('disabledPlugins', ['zaehler', 'system-monitor'])
    settings.set('disabledPlugins', ['system-monitor'])

    expect(seen()).toEqual([
      ['extension.disabled', { extension: 'system-monitor', kind: 'core', reason: 'switched-off' }],
      ['extension.enabled', { extension: 'zaehler', kind: 'user' }]
    ])
  })

  it('ein Setzen ohne Änderung und andere Einstellungen melden nichts; eine ungültige ID fällt weg', () => {
    const { settings, seen } = setup(['zaehler'])

    settings.set('disabledPlugins', ['zaehler'])
    settings.set('autoSave', true)
    settings.set('disabledPlugins', ['zaehler', 'Kein Name'])

    expect(seen()).toEqual([])
  })

  it('schaltet die Aufsicht nach Fehlschlägen ab, kommt extension.disabled mit Grund und Ordner der Instanz', () => {
    const { switchEvents, seen } = setup()

    switchEvents.failed('zaehler.f1', 'crashed')
    switchEvents.failed('anderer', 'too-slow')

    expect(seen()).toEqual([
      ['extension.disabled', { extension: 'zaehler', kind: 'user', reason: 'crashed', environment }],
      ['extension.disabled', { extension: 'anderer', kind: 'user', reason: 'too-slow' }]
    ])
  })

  it('nach dispose meldet der Schalter nichts mehr', () => {
    const { settings, switchEvents, seen } = setup()
    switchEvents.dispose()
    settings.set('disabledPlugins', ['zaehler'])
    expect(seen()).toEqual([])
  })
})
