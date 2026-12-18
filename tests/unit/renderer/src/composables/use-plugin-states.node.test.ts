import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { useSettingsStore } from '@src/renderer/src/stores/settings'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('usePluginStates: der Schalter der Liste in der Oberfläche (erweiterungen/07)', () => {
  it('ohne Eintrag läuft jede Kern-Erweiterung', () => {
    const { states, running } = usePluginStates()
    expect(states.value.get('system-monitor')).toEqual({ state: 'ready' })
    expect(running.value.has('system-monitor')).toBe(true)
  })

  it('Ausschalten merkt die Erweiterung in der Einstellung, Einschalten nimmt sie wieder heraus', () => {
    const { states, running, setEnabled } = usePluginStates()
    setEnabled('system-monitor', false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'disabledPlugins', value: ['system-monitor'] })
    expect(states.value.get('system-monitor')).toEqual({ state: 'off' })
    expect(running.value.has('system-monitor')).toBe(false)
    setEnabled('system-monitor', true)
    expect(useSettingsStore().values.disabledPlugins).toEqual([])
    expect(running.value.has('system-monitor')).toBe(true)
  })

  it('eine fremde Kennung in der Einstellung bleibt beim Schalten stehen', () => {
    useSettingsStore().set('disabledPlugins', ['weg'])
    usePluginStates().setEnabled('system-monitor', false)
    expect(useSettingsStore().values.disabledPlugins).toEqual(['weg', 'system-monitor'])
  })
})
