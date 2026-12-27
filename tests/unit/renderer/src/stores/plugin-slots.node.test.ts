/**
 * Der Store `plugin-slots` nimmt Teile von Kern- und Nutzer-Erweiterungen in derselben Form (`slotsByPlugin`) und
 * folgt für beide demselben Schalter (erweiterungen/25).
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { slotsByPlugin } from '@src/renderer/src/plugins/define'
import { usePluginRegisterStore } from '@src/renderer/src/stores/plugin-register'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { corePlugins } from '@src/shared/plugins'
import type { Plugin } from '@src/shared/plugins/define'
import { fakeApi } from '../../../api-module'
import { probeManifest, userProbe } from '@tests/support/user-probe'

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

const coreWord = { name: 'KernWort' }
const userWord = { name: 'NutzerWort' }

describe('Teile von Kern und Nutzern im Store plugin-slots (erweiterungen/25)', () => {
  it('eine Probe je Herkunft: beide da; der Schalter nimmt je genau die eine weg und bringt sie wieder', async () => {
    // Breit typisiert: Ohne den Systemmonitor (Probe „Entfernen“, erweiterungen/22) übersetzt der Vergleich weiter.
    const plugins: readonly Plugin[] = corePlugins
    const monitor = plugins.find(({ id }) => id === 'system-monitor')
    if (!monitor) throw new Error('system-monitor fehlt')
    const zaehler = userProbe(probeManifest('zaehler'))
    usePluginRegisterStore().connectUsers(() => [zaehler])
    const slots = usePluginSlotsStore()
    slots.parts = slotsByPlugin([{ plugin: monitor, statusItems: [coreWord] }])
    slots.userParts = slotsByPlugin([{ plugin: zaehler, statusItems: [userWord] }])
    expect(slots.statusItems).toEqual([coreWord, userWord])

    usePluginStates().setEnabled('zaehler', false)
    await nextTick()
    expect(slots.statusItems).toEqual([coreWord])
    usePluginStates().setEnabled('zaehler', true)
    await nextTick()
    expect(slots.statusItems).toEqual([coreWord, userWord])

    usePluginStates().setEnabled('system-monitor', false)
    await nextTick()
    expect(slots.statusItems).toEqual([userWord])
    usePluginStates().setEnabled('system-monitor', true)
    await nextTick()
    expect(slots.statusItems).toEqual([coreWord, userWord])
  })

  it('ohne Erweiterung von Nutzern bleibt userParts leer', () => {
    expect(usePluginSlotsStore().userParts).toEqual([])
  })
})
