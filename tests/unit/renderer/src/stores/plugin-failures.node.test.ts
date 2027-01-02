/**
 * Kern-Erweiterungen, deren Start im Hauptprozess fehlschlug, im Fenster (erweiterungen/07): gelesen über
 * `app.pluginFailures`, als Zustand je Erweiterung; ein Schalten liest neu, denn Aus und wieder Ein versucht es neu.
 * Der Schalter zählt sie wie „aus“: Wer sie nutzt, braucht sie.
 */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { usePluginFailuresStore } from '@src/renderer/src/stores/plugin-failures'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { fakeApi } from '../../../api-module'

let failed: { id: string; reason: 'load-failed' }[]

beforeEach(() => {
  setActivePinia(createPinia())
  failed = [{ id: 'inbox', reason: 'load-failed' }]
  fakeApi().answer(contract.app.pluginFailures, () => failed)
})

describe('Fehlgeschlagene Kern-Erweiterungen im Fenster (erweiterungen/07)', () => {
  it('liest die Fehlschläge; die Erweiterung läuft nicht, und ein Schalten liest neu', async () => {
    const store = usePluginFailuresStore()
    const { running } = usePluginStates()
    expect(running.value.has('inbox')).toBe(true)
    await store.load()
    expect(store.failures).toEqual(new Map([['inbox', 'load-failed']]))
    expect(running.value.has('inbox')).toBe(false)

    failed = []
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { canvas: 'off' } }
    await flushPromises()
    expect(store.failures.size).toBe(0)
  })
})
