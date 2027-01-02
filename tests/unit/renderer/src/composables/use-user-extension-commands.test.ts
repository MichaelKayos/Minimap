/**
 * Kürzel und Menü-Einträge der Nutzer-Erweiterungen lösen ihren Befehl aus (erweiterungen/28): das Bündel lädt beim
 * ersten Mal, die Taste geht nicht weiter; ein vergebenes Kürzel (Kern zuerst, dann die frühere) und ein
 * abgeschalteter Befehl lösen nichts aus.
 */
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import mitMenue from '@fixtures/erweiterungen/manifeste/gueltig/mit-menue.json'
import { contract } from '@src/shared/contract'
import type { HostInfo } from '@src/shared/host'
import { useUserExtensionCommands } from '@src/renderer/src/composables/use-user-extension-commands'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

const counted = vi.fn()
const second = vi.fn()
const Probe = defineComponent({
  setup() {
    useUserExtensionCommands()
    return () => h('div')
  }
})

async function mounted(
  extra: readonly { id: string; place: 'user'; state: { kind: 'ready' }; manifest: object }[] = []
) {
  const api = createFakeApi({ host: { id: 'linux' } as HostInfo })
  api.answer(contract.userExtensions.list, () => [
    { id: 'menue-zaehler', place: 'user', state: { kind: 'ready' }, manifest: mitMenue },
    ...extra
  ])
  const result = mountWithApp(Probe, { api, attach: true })
  await useUserExtensionsStore().load()
  return result
}

const press = (init: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  window.dispatchEvent(event)
  return event
}

beforeEach(() => {
  loadBundle.mockReset()
  counted.mockReset()
  second.mockReset()
  loadBundle.mockImplementation(async (url) =>
    url.includes('zweiter')
      ? { default: { commands: { zaehlen: second } } }
      : { default: { commands: { zaehlen: counted } } }
  )
})

describe('useUserExtensionCommands (erweiterungen/28)', () => {
  it('das Kürzel lädt das Bündel beim ersten Mal und führt den Befehl aus; die Taste geht nicht weiter', async () => {
    const { wrapper } = await mounted()
    expect(loadBundle).not.toHaveBeenCalled()
    const event = press({ key: 'k', ctrlKey: true, altKey: true })
    await flushPromises()
    expect(event.defaultPrevented).toBe(true)
    expect(counted).toHaveBeenCalledOnce()
    press({ key: 'k', ctrlKey: true, altKey: true })
    await flushPromises()
    expect(counted).toHaveBeenCalledTimes(2)
    expect(loadBundle).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('der Eintrag im App-Menü führt denselben Befehl aus', async () => {
    const { wrapper, api } = await mounted()
    api.emit('app.userCommandRequested', 'menue-zaehler.zaehlen')
    await flushPromises()
    expect(counted).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('steht der Eintrag schon im Menü, während das Fenster die Liste noch liest, wartet der Klick darauf', async () => {
    const { wrapper, api } = await mounted()
    const entry = (kind: 'ready' | 'untrusted') => ({
      id: 'menue-zaehler',
      place: 'user' as const,
      state: { kind },
      manifest: mitMenue
    })
    api.answer(contract.userExtensions.list, () => [entry('untrusted')])
    const users = useUserExtensionsStore()
    await users.load()
    api.answer(contract.userExtensions.list, () => [entry('ready')])
    void users.load()
    api.emit('app.userCommandRequested', 'menue-zaehler.zaehlen')
    await flushPromises()
    expect(counted).toHaveBeenCalledOnce()
    api.emit('app.userCommandRequested', 'fremd.zaehlen')
    await flushPromises()
    expect(counted).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('schließt das Fenster, während der Klick wartet, läuft nichts mehr', async () => {
    const { wrapper, api } = await mounted()
    const users = useUserExtensionsStore()
    const entry = { id: 'menue-zaehler', place: 'user' as const, state: { kind: 'ready' as const }, manifest: mitMenue }
    api.answer(contract.userExtensions.list, () => [])
    await users.load()
    api.answer(contract.userExtensions.list, () => [entry])
    void users.load()
    api.emit('app.userCommandRequested', 'menue-zaehler.zaehlen')
    wrapper.unmount()
    await flushPromises()
    expect(counted).not.toHaveBeenCalled()
  })

  it('die spätere mit derselben Taste löst nicht aus; abgeschaltet löst keine aus', async () => {
    const { wrapper } = await mounted([
      { id: 'zweiter', place: 'user', state: { kind: 'ready' }, manifest: { ...mitMenue, id: 'zweiter' } }
    ])
    press({ key: 'k', ctrlKey: true, altKey: true })
    await flushPromises()
    expect([counted.mock.calls.length, second.mock.calls.length]).toEqual([1, 0])
    useSettingsStore().values = {
      ...useSettingsStore().values,
      pluginSwitches: { 'menue-zaehler': 'off', zweiter: 'off' }
    }
    await flushPromises()
    const event = press({ key: 'k', ctrlKey: true, altKey: true })
    await flushPromises()
    expect(event.defaultPrevented).toBe(false)
    expect([counted.mock.calls.length, second.mock.calls.length]).toEqual([1, 0])
    wrapper.unmount()
  })
})
