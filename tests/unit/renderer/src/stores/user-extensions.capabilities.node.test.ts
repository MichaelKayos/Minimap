/**
 * Fähigkeiten von Nutzer-Erweiterungen im Fenster, durch den Store `user-extensions` (erweiterungen/26, Kriterien 6
 * und 8): Aus dem Manifest steht der Stellvertreter in `userParts`; beim ersten Gebrauch lädt das Bündel und der
 * Kern liest seine geprüfte Antwort. Bietet eine zweite dieselbe Fähigkeit an, steht sie in der Liste mit „steht
 * zurück“.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { contract } from '@src/shared/contract'
import { useAgentProfiles } from '@src/renderer/src/composables/use-agent-defaults'
import { useExtensionList } from '@src/renderer/src/composables/use-extension-list'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { useCapabilitiesStore } from '@src/renderer/src/stores/capabilities'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { fakeApi } from '../../../api-module'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

const manifest = (id: string) => ({
  id,
  name: id,
  version: '1.0.0',
  minAppVersion: '0.1.0',
  renderer: 'dist/renderer.js',
  capabilities: ['agent-directory'],
  messages: { en: {} }
})

beforeEach(() => {
  setActivePinia(createPinia())
  loadBundle.mockReset()
  const api = fakeApi()
  api.answer(contract.userExtensions.list, () => [
    { id: 'erste', place: 'user', state: { kind: 'ready' }, manifest: manifest('erste') },
    { id: 'zweite', place: 'user', state: { kind: 'ready' }, manifest: manifest('zweite') }
  ])
  api.answer(contract.extensionApi.settings, () => ({ app: {}, folder: {} }))
})

describe('Fähigkeiten einer Nutzer-Erweiterung im Fenster (erweiterungen/26)', () => {
  it('ohne Inbox gilt die erste: ihr Bündel lädt beim ersten Gebrauch, die zweite steht zurück', async () => {
    loadBundle.mockResolvedValue({
      default: {
        capabilities: { 'agent-directory': { profiles: () => ({ value: [{ id: 'r', name: 'R', body: '' }] }) } }
      }
    })
    const store = useUserExtensionsStore()
    await store.load()
    usePluginStates().setEnabled('inbox', false)
    await nextTick()
    const profiles = useAgentProfiles()
    expect(profiles.value).toEqual([])
    await vi.waitFor(() => expect(profiles.value.map(({ id }) => id)).toEqual(['r']))
    expect(loadBundle).toHaveBeenCalledOnce()
    expect(loadBundle).toHaveBeenCalledWith('minimap-extension://erste/dist/renderer.js')
    const states = useExtensionList().entries.value.map(({ id, state }) => [id, state.kind])
    expect(states).toContainEqual(['erste', 'on'])
    expect(states).toContainEqual(['zweite', 'standing-by'])
  })
  it('nennt das Bündel der ersten die Fähigkeit nicht: fehlgeschlagen mit load-failed, der nächste Anbieter gilt', async () => {
    const second = { profiles: () => ({ value: [{ id: 'z', name: 'Z', body: '' }] }) }
    loadBundle.mockImplementation(async (url) =>
      url.includes('//erste/')
        ? { default: { capabilities: {} } }
        : { default: { capabilities: { 'agent-directory': second } } }
    )
    const store = useUserExtensionsStore()
    await store.load()
    usePluginStates().setEnabled('inbox', false)
    await nextTick()
    const profiles = useAgentProfiles()
    expect(profiles.value).toEqual([])
    await vi.waitFor(() => expect(store.failureOf('erste')).toBe('load-failed'))
    await vi.waitFor(() => expect(profiles.value.map(({ id }) => id)).toEqual(['z']))
  })
})

it('gleiche Kennung in zwei Ordnern: nur die aktuelle Instanz darf neue Aufrufe annehmen', async () => {
  let scope = 'f1'
  fakeApi().answer(contract.userExtensions.list, () => [
    { id: 'erste', place: 'folder', scope, state: { kind: 'ready' }, manifest: manifest('erste') }
  ])
  const deactivate = vi.fn()
  loadBundle.mockImplementation(async (url) => ({
    default: {
      deactivate,
      capabilities: {
        'agent-directory': {
          profiles: () => ({ value: [{ id: url.includes('.f1/') ? 'a' : 'b', name: 'R', body: '' }] })
        }
      }
    }
  }))
  const store = useUserExtensionsStore()
  const directory = () => useCapabilitiesStore().get('agent-directory')
  usePluginStates().setEnabled('inbox', false)
  await store.load()
  const first = directory()
  await vi.waitFor(() => expect(first?.profiles()).toMatchObject({ value: [{ id: 'a' }] }))
  await store.load()
  expect(directory()).toBe(first)
  scope = 'f2'
  await store.load()
  expect(first?.profiles()).toEqual({ reason: 'unavailable' })
  expect(deactivate).toHaveBeenCalledOnce()
  expect(loadBundle).toHaveBeenCalledOnce()
  const second = directory()
  await vi.waitFor(() => expect(second?.profiles()).toMatchObject({ value: [{ id: 'b' }] }))
  usePluginStates().setEnabled('erste', false)
  await nextTick()
  expect(second?.profiles()).toEqual({ reason: 'unavailable' })
  usePluginStates().setEnabled('erste', true)
  await nextTick()
  expect(second?.profiles()).toEqual({ reason: 'unavailable' })
  expect(useCapabilitiesStore().all('agent-directory')).toHaveLength(1)
})
