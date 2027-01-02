/**
 * Die Fähigkeiten im Fenster (erweiterungen/26, Kriterien 5, 6): ohne Anbieter keine; der erste der Liste gilt, die
 * übrigen stehen zurück; geht er aus, gilt ohne Neustart der nächste.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { defineAsyncComponent, nextTick, shallowRef } from 'vue'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { useCapabilitiesStore } from '@src/renderer/src/stores/capabilities'
import { usePluginRegisterStore } from '@src/renderer/src/stores/plugin-register'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { mergeSlots } from '@src/renderer/src/frame/plugin-slots'
import { fakeApi } from '../../../api-module'
import mitFaehigkeit from '@fixtures/erweiterungen/manifeste/gueltig/mit-faehigkeit.json'
import { useAgentProfiles } from '@src/renderer/src/composables/use-agent-defaults'
import { userSlotOf } from '@src/renderer/src/extensions/user-slots'
import { probeManifest, userProbe } from '@tests/support/user-probe'

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

const directory = (id: string) => ({
  profiles: () => ({ value: [{ id, name: id, body: '' }] }),
  defaults: () => ({ value: [] })
})
/** Bietet `agent-directory` im Renderer-Bündel an (ohne Bündel ist das Manifest ungültig). */
const offering = { renderer: 'dist/renderer.js', capabilities: ['agent-directory'] }
const part = (id: string) => ({ id, slots: mergeSlots([]), capabilities: { 'agent-directory': directory(id) } })

describe('Store capabilities (erweiterungen/26)', () => {
  it('ohne Anbieter undefined, all leer, niemand steht zurück', () => {
    const capabilities = useCapabilitiesStore()
    expect(capabilities.get('worktree-view')).toBeUndefined()
    expect(capabilities.all('worktree-view')).toEqual([])
    expect(capabilities.standingBy.size).toBe(0)
  })

  it('zwei Anbieter: der erste gilt, der zweite steht zurück; abgeschaltet gilt der zweite', async () => {
    const first = userProbe(probeManifest('erste', offering))
    const second = userProbe(probeManifest('zweite', offering))
    usePluginRegisterStore().connectUsers(() => [first, second])
    usePluginSlotsStore().userParts = [part('erste'), part('zweite')]
    // Die Inbox des Kerns bietet `agent-directory` auch an; ohne sie stehen die beiden allein da.
    usePluginStates().setEnabled('inbox', false)
    await nextTick()
    const capabilities = useCapabilitiesStore()
    expect(capabilities.get('agent-directory')?.profiles()).toMatchObject({ value: [{ id: 'erste' }] })
    expect(capabilities.standingBy.get('zweite')).toEqual(['agent-directory'])

    usePluginStates().setEnabled('erste', false)
    await nextTick()
    expect(capabilities.get('agent-directory')?.profiles()).toMatchObject({ value: [{ id: 'zweite' }] })
    expect(capabilities.standingBy.size).toBe(0)
  })

  it('der Kern geht vor: Mit der Inbox steht eine Nutzer-Erweiterung zurück', () => {
    const user = userProbe(probeManifest('verzeichnis', offering))
    usePluginRegisterStore().connectUsers(() => [user])
    usePluginSlotsStore().userParts = [part('verzeichnis')]
    expect(useCapabilitiesStore().standingBy.get('verzeichnis')).toEqual(['agent-directory'])
  })

  it('eine Nutzer-Erweiterung, die das Register nicht eintrug, bietet nichts an', () => {
    const clash = userProbe(probeManifest('inbox', offering))
    usePluginRegisterStore().connectUsers(() => [clash])
    usePluginSlotsStore().userParts = [part('inbox')]
    expect(usePluginSlotsStore().known.map(({ id }) => id)).not.toContain('inbox')
  })
  it('eine Nutzer-Erweiterung aus dem Manifest bietet agent-directory an; der Kern liest sie wie die Inbox', async () => {
    const user = userProbe(mitFaehigkeit)
    usePluginRegisterStore().connectUsers(() => [user])
    const bundle = { profiles: () => ({ value: [{ id: 'aus-dem-buendel', name: 'B', body: '' }] }) }
    usePluginSlotsStore().userParts = [
      userSlotOf(user, async () => bundle, {
        current: () => true,
        log: { error: () => undefined },
        invalid: () => undefined,
        reactivity: { cell: () => shallowRef(), lazyComponent: defineAsyncComponent },
        containers: { list: () => ({}), section: () => ({}), count: () => undefined }
      })
    ]
    usePluginStates().setEnabled('inbox', false)
    await nextTick()
    const profiles = useAgentProfiles()
    // Vor dem Laden leer (`unavailable`), danach die geprüften Profile des Bündels, ohne Neustart.
    expect(profiles.value).toEqual([])
    await new Promise((resolve) => setTimeout(resolve))
    expect(profiles.value.map(({ id }) => id)).toEqual(['aus-dem-buendel'])
  })
})
