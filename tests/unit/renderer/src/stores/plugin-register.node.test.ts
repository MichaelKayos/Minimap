/**
 * Das Register im Fenster (erweiterungen/25): Kern- und Nutzer-Erweiterungen in einer Liste, ein Schalter für beide.
 * Eine Nutzer-Erweiterung, die eine Kern-Erweiterung nutzt, braucht sie, wenn diese aus ist; ein Name, den schon
 * das Register trägt, lässt nur diese eine fehlschlagen.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { readUserExtensions, userEntries } from '@src/renderer/src/extensions/user-entries'
import { usePluginFailuresStore } from '@src/renderer/src/stores/plugin-failures'
import { usePluginRegisterStore } from '@src/renderer/src/stores/plugin-register'
import { contract } from '@src/shared/contract'
import { corePlugins } from '@src/shared/plugins'
import { manifestToPlugin } from '@src/shared/plugins/manifest-to-plugin'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import type { Plugin } from '@src/shared/plugins/define'
import { fakeApi } from '../../../api-module'
import { probeManifest, userProbe } from '@tests/support/user-probe'

let api: ReturnType<typeof fakeApi>
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('usePluginRegisterStore (erweiterungen/25)', () => {
  it('eine Nutzer-Erweiterung mit uses inbox braucht sie, wenn die Inbox aus ist, und läuft nicht', async () => {
    const register = usePluginRegisterStore()
    register.connectUsers(() => [userProbe(probeManifest('postfach', { uses: ['inbox'] }))])
    expect(register.running.has('postfach')).toBe(true)
    expect(register.running.has('inbox')).toBe(true)

    await register.setEnabled('inbox', false)
    expect(register.states.get('postfach')).toEqual({ state: 'needs', missing: ['inbox'] })
    expect(register.running.has('postfach')).toBe(false)

    await register.setEnabled('inbox', true)
    expect(register.running.has('postfach')).toBe(true)
  })

  it('derselbe Schalter schaltet eine Nutzer-Erweiterung aus und an', async () => {
    const register = usePluginRegisterStore()
    register.connectUsers(() => [userProbe(probeManifest('zaehler'))])
    await register.setEnabled('zaehler', false)
    expect(useSettingsStore().values.pluginSwitches).toEqual({ zaehler: 'off' })
    expect(register.states.get('zaehler')).toEqual({ state: 'off' })
    expect(register.running.has('zaehler')).toBe(false)
    await register.setEnabled('zaehler', true)
    expect(register.running.has('zaehler')).toBe(true)
  })

  it('ein Name, den schon das Register trägt: diese steht in failed, eine zweite läuft, nichts wirft', () => {
    const register = usePluginRegisterStore()
    // Die `id` einer Kern-Erweiterung ist ein Name im Register.
    const twin = userProbe(probeManifest('inbox'))
    const other = userProbe(probeManifest('andere'))
    expect(() => register.connectUsers(() => [twin, other])).not.toThrow()
    expect(register.failed).toEqual(new Map([['inbox', 'name-conflict']]))
    expect(register.plugins.filter(({ origin }) => origin === 'user')).toEqual([other])
    expect(register.running.has('andere')).toBe(true)
  })

  it('folgt der angemeldeten Quelle reaktiv', () => {
    const register = usePluginRegisterStore()
    const users = shallowRef<readonly Plugin[]>([])
    register.connectUsers(() => users.value)
    expect(register.running.has('zaehler')).toBe(false)
    users.value = [userProbe(probeManifest('zaehler'))]
    expect(register.running.has('zaehler')).toBe(true)
  })

  it('Store und Liste rechnen dieselbe Folge: Kern im Hauptprozess fehlgeschlagen, Nutzer nennt ihn in uses', async () => {
    api.answer(contract.app.pluginFailures, () => [{ id: 'inbox', reason: 'load-failed' }])
    await usePluginFailuresStore().load()
    const list = readUserExtensions([
      {
        id: 'postfach',
        place: 'user',
        state: { kind: 'ready' },
        manifest: probeManifest('postfach', { uses: ['inbox'] })
      },
      { id: 'frei', place: 'user', state: { kind: 'ready' }, manifest: probeManifest('frei') }
    ])
    const register = usePluginRegisterStore()
    register.connectUsers(() => list.flatMap(({ manifest }) => (manifest ? [manifestToPlugin(manifest)] : [])))
    const core = [...register.running].filter((id) => corePlugins.some((plugin) => plugin.id === id))
    const entries = userEntries(list, { disabled: [], core, values: {}, language: 'en' })
    const listed = entries.flatMap(({ id, state }) => (state.kind === 'on' ? [id] : []))
    expect(listed).toEqual(['frei'])
    expect(listed).toEqual(list.map(({ id }) => id).filter((id) => register.running.has(id)))
    expect(register.states.get('postfach')).toEqual({ state: 'needs', missing: ['inbox'] })
    expect(entries[0]?.state).toEqual({ kind: 'needs', dependency: 'inbox' })
  })
})
