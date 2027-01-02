/**
 * Geladener Code bleibt bis zum Neuladen (erweiterungen/96, E273): Läuft eine Erweiterung nicht mehr, deren Bündel
 * dieses Fenster geladen hat, sagt es ihr Eintrag; war es nie geladen, nicht. Neu lädt nichts von selbst.
 */
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { fakeApi } from '../../../api-module'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))
// Ob das Fenster ein gescheitertes Bündel bekam, sagt sonst der Browser (E2E, erweiterungen/97).
const bundleDelivered = vi.hoisted(() => vi.fn<(url: string) => Promise<boolean>>())
vi.mock('@src/renderer/src/extensions/bundle-delivered', () => ({ bundleDelivered }))

const listed = (id: string) => ({
  id,
  place: 'user' as const,
  state: { kind: 'ready' as const },
  manifest: {
    id,
    name: id,
    version: '1.0.0',
    minAppVersion: '0.1.0',
    renderer: 'dist/renderer.js',
    contributes: { commands: { zaehlen: { title: 'count' } } },
    messages: { en: { count: 'Count' } }
  }
})

let api: ReturnType<typeof fakeApi>
beforeEach(() => {
  setActivePinia(createPinia())
  loadBundle.mockReset()
  loadBundle.mockResolvedValue({ default: { commands: { zaehlen: () => {} } } })
  bundleDelivered.mockReset()
  bundleDelivered.mockResolvedValue(false)
  api = fakeApi()
  api.answer(contract.userExtensions.list, () => [listed('geladen'), listed('ungenutzt')])
})

const staying = (store: ReturnType<typeof useUserExtensionsStore>) =>
  store.entries('de').flatMap(({ id, codeStays }) => (codeStays ? [id] : []))
const switchTo = async (state: 'on' | 'off') => {
  useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { geladen: state, ungenutzt: state } }
  await nextTick()
}

describe('Geladener Code nach dem Abschalten (erweiterungen/96)', () => {
  it('nur die geladene trägt den Hinweis, sobald sie aus ist; wieder an, trägt sie ihn nicht', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    await store.run('geladen', 'zaehlen')
    expect(staying(store)).toEqual([])
    await switchTo('off')
    expect(staying(store)).toEqual(['geladen'])
    expect(api.userExtensions.reloadWindow).not.toHaveBeenCalled()
    await switchTo('on')
    expect(staying(store)).toEqual([])
    // Ohne neues Laden wieder aus: Der Code von vorher ist noch da.
    await switchTo('off')
    expect(staying(store)).toEqual(['geladen'])
  })

  it('kommt das Bündel erst nach dem Abschalten an, steht der Hinweis danach da', async () => {
    const store = useUserExtensionsStore()
    await store.load()
    let arrive = (_bundle: unknown): void => undefined
    loadBundle.mockReturnValue(new Promise((resolve) => (arrive = resolve)))
    const running = store.run('geladen', 'zaehlen')
    await switchTo('off')
    expect(staying(store)).toEqual([])
    arrive({ default: {} })
    await running
    expect(staying(store)).toEqual(['geladen'])
  })

  it('erneutes Lesen nach dem Menüaufruf behält den Ladefehler nur beim selben Bündel', async () => {
    let hash = 'a'.repeat(64)
    api.answer(contract.userExtensions.list, () => [{ ...listed('geladen'), hash }])
    loadBundle.mockRejectedValue(new Error('404'))
    const store = useUserExtensionsStore()
    await store.load()
    expect(await store.run('geladen', 'zaehlen')).toEqual({ reason: 'load-failed' })
    await store.load()
    expect(store.failureOf('geladen')).toBe('load-failed')
    await store.reload('geladen')
    expect(store.failureOf('geladen')).toBeUndefined()
    expect(await store.run('geladen', 'zaehlen')).toEqual({ reason: 'load-failed' })
    hash = 'b'.repeat(64)
    await store.load()
    expect(store.failureOf('geladen')).toBeUndefined()
  })

  it('ein Bündel, das nicht lädt, ließ keinen Code zurück', async () => {
    loadBundle.mockRejectedValue(new Error('404'))
    const store = useUserExtensionsStore()
    await store.load()
    await store.run('geladen', 'zaehlen')
    expect(staying(store)).toEqual([])
  })

  it('kam es an und scheiterte dann, kann Code laufen: Der Hinweis steht da, auch als „lädt nicht“ (M2-63)', async () => {
    loadBundle.mockRejectedValue(new Error('nach dem Start geworfen'))
    bundleDelivered.mockResolvedValue(true)
    const store = useUserExtensionsStore()
    await store.load()
    expect(await store.run('geladen', 'zaehlen')).toEqual({ reason: 'load-failed' })
    expect(bundleDelivered).toHaveBeenCalledExactlyOnceWith(loadBundle.mock.lastCall?.[0])
    expect(staying(store)).toEqual(['geladen'])
  })
})
