/**
 * Inhaltsarten der Felder aus Nutzer-Erweiterungen (erweiterungen/24, Kriterien 2 und 4): welche Ansicht das Feld für
 * eine Datei wählt. Läuft die Probe `ansicht-probe`, zeigt sie Dateien auf `.count`; ihr Bündel lädt erst beim Laden
 * der Ansicht. Aus, fehlgeschlagen und nicht vertraut: keine Ansicht, das Feld zeigt Text. Fehlt dem Bündel die
 * Ansicht, steht sie als `load-failed`. Zwei Felder laden dieselbe Ansicht einmal; nach „Neu laden“ lädt sie neu.
 */
import probe from '@fixtures/erweiterungen/ansicht-probe/extension.json'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { contract } from '@src/shared/contract'
import type { LoadState } from '@src/shared/extension-api/discover'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { fakeApi } from '../../../api-module'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

type Listed = { id: string; place: 'user' | 'folder'; state: LoadState; manifest: unknown }
let listed: Listed[]

beforeEach(() => {
  setActivePinia(createPinia())
  loadBundle.mockReset()
  loadBundle.mockImplementation(() => import('@fixtures/erweiterungen/ansicht-probe/dist/renderer.js'))
  listed = [{ id: 'ansicht-probe', place: 'user', state: { kind: 'ready' }, manifest: probe }]
  const api = fakeApi()
  api.answer(contract.userExtensions.list, () => listed)
  api.answer(contract.extensionApi.settings, () => ({ app: {}, folder: {} }))
})

async function loaded() {
  const store = useUserExtensionsStore()
  await store.load()
  await nextTick()
  return { store, slots: usePluginSlotsStore() }
}

describe('Ansicht einer Nutzer-Erweiterung im Feld (erweiterungen/24)', () => {
  it('läuft sie, hat eine Datei ihrer Endung ihre Ansicht; das Bündel lädt erst mit der Ansicht', async () => {
    const { slots } = await loaded()
    const view = slots.paneKindView('notizen/stand.COUNT')
    expect(view).toBeDefined()
    expect(slots.paneKindView('stand.md')).toBeUndefined()
    expect(loadBundle).not.toHaveBeenCalled()
    const { default: shell } = await view!.load()
    expect(shell).toBeTypeOf('object')
    expect(loadBundle).toHaveBeenCalledWith('minimap-extension://ansicht-probe/dist/renderer.js')
    expect(view!.banner('invalidAtStart')).toEqual({
      text: 'The count cannot be shown; this is its source.',
      lang: 'en'
    })
  })

  it('aus: keine Ansicht; wieder an: wieder eine', async () => {
    const { slots } = await loaded()
    usePluginStates().setEnabled('ansicht-probe', false)
    await nextTick()
    expect(slots.paneKindView('stand.count')).toBeUndefined()
    usePluginStates().setEnabled('ansicht-probe', true)
    await nextTick()
    expect(slots.paneKindView('stand.count')).toBeDefined()
  })

  it('nicht vertraut (aus dem Ordner) und fehlgeschlagen: keine Ansicht', async () => {
    listed = [
      { id: 'ansicht-probe', place: 'folder', state: { kind: 'untrusted' }, manifest: probe },
      { id: 'zweite', place: 'user', state: { kind: 'failed', reason: 'load-failed' }, manifest: probe }
    ]
    const { slots } = await loaded()
    expect(slots.paneKindView('stand.count')).toBeUndefined()
  })

  it('fehlt dem Bündel die Ansicht: load-failed, danach keine Ansicht, die Hülle meldet unavailable', async () => {
    loadBundle.mockImplementation(async () => ({ default: { commands: {} } }))
    const { store, slots } = await loaded()
    const view = slots.paneKindView('stand.count')
    await view!.load()
    await vi.waitFor(() => expect(store.failureOf('ansicht-probe')).toBe('load-failed'))
    expect(slots.paneKindView('stand.count')).toBeUndefined()
  })

  it('derselbe Lader, solange das Bündel bleibt; nach „Neu laden“ ein neuer', async () => {
    const { store, slots } = await loaded()
    const first = slots.paneKindView('a.count')
    usePluginStates().setEnabled('inbox', false)
    await nextTick()
    expect(slots.paneKindView('b.count')?.load).toBe(first?.load)
    await store.reload('ansicht-probe')
    await nextTick()
    expect(slots.paneKindView('a.count')?.load).not.toBe(first?.load)
  })
})
