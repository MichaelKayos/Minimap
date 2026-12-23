import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { usePluginRegisterStore } from '@src/renderer/src/stores/plugin-register'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { definePlugin } from '@src/shared/plugins/define'

/** Eine Probe mit Vorgabe aus (erweiterungen/37); im Register wie eine Kern-Erweiterung. */
const probe = definePlugin({
  id: 'probe',
  defaultSwitch: 'off',
  contract: {},
  messages: { de: {}, en: {} },
  settings: {},
  menuCommands: {},
  pages: {}
})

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

  it('Ausschalten merkt die Erweiterung in der Einstellung, Einschalten schreibt ausdrücklich „an“ (erweiterungen/37)', () => {
    const { states, running, setEnabled } = usePluginStates()
    setEnabled('system-monitor', false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'pluginSwitches', value: { 'system-monitor': 'off' } })
    expect(states.value.get('system-monitor')).toEqual({ state: 'off' })
    expect(running.value.has('system-monitor')).toBe(false)
    setEnabled('system-monitor', true)
    expect(useSettingsStore().values.pluginSwitches).toEqual({ 'system-monitor': 'on' })
    expect(running.value.has('system-monitor')).toBe(true)
  })

  it('eine fremde Kennung in der Einstellung bleibt beim Schalten stehen', () => {
    useSettingsStore().set('pluginSwitches', { weg: 'off' })
    usePluginStates().setEnabled('system-monitor', false)
    expect(useSettingsStore().values.pluginSwitches).toEqual({ weg: 'off', 'system-monitor': 'off' })
  })

  it('Schalten schreibt ausdrücklich „an“ oder „aus“; eine Probe mit Vorgabe aus steht frisch als „aus“ (erweiterungen/37)', () => {
    usePluginRegisterStore().connectUsers(() => [probe])
    const { states, setEnabled } = usePluginStates()
    expect(states.value.get('probe')).toEqual({ state: 'off' })
    setEnabled('probe', true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'pluginSwitches', value: { probe: 'on' } })
    expect(states.value.get('probe')).toEqual({ state: 'ready' })
    setEnabled('probe', false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'pluginSwitches', value: { probe: 'off' } })
  })
})
