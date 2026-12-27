/**
 * Studio aus, ohne Neustart (erweiterungen/36, Kriterium 3): Die Tabs des Studios fallen aus dem Fenster und ihre
 * Gäste schließen, Chat-Tabs der Vorschau bleiben; gemerkt wird dabei nichts. Kommt das Studio wieder, liest
 * `restore` den Stand von der Platte neu.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { DEFAULT_VIEWPORT } from '@src/shared/browser'
import { browser } from '@src/shared/contract/browser'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { fakeApi } from '../../../api-module'

const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } as const
const file = { kind: 'file', path: 'docs/clickdummy.html' } as const

beforeEach(() => {
  setActivePinia(createPinia())
  let epoch = 0
  fakeApi().answer(browser.restore, () => ({
    tabs: [{ source: file, viewport: DEFAULT_VIEWPORT }],
    active: 0,
    draft: null
  }))
  fakeApi().answer(browser.save, () => true)
  fakeApi().answer(browser.closeTab, () => undefined)
  fakeApi().answer(browser.openTab, () => ({ documentEpoch: ++epoch }))
  fakeApi().answer(browser.navigate, () => ({ documentEpoch: ++epoch }))
})

describe('Browser-Tabs, wenn das Studio ausgeht (erweiterungen/36)', () => {
  it('Studio-Tabs fallen weg, Chat-Tabs bleiben, nichts wird gemerkt; wieder an kommen die gemerkten zurück', async () => {
    const store = useBrowserTabsStore()
    await store.openTab(dev)
    const chat = await store.openCheckTab(file, 'chat', true)
    if (typeof chat !== 'string') throw new Error('Chat-Tab fehlt')
    // Nur geöffnete Tabs haben einen Gast; der gemerkte wartet, bis er sichtbar wird.
    const studioTabs = store.tabs.filter((tab) => !tab.chat && tab.opened).map(({ id }) => id)
    expect(studioTabs.length).toBeGreaterThan(0)
    const saves = fakeApi().browser.save.mock.calls.length

    usePluginStates().setEnabled('design-studio', false)
    await nextTick()
    expect(store.tabs.map(({ id }) => id)).toEqual([chat])
    expect(store.activeId).toBe(chat)
    expect(fakeApi().browser.save.mock.calls.length).toBe(saves)
    for (const tabId of studioTabs) expect(fakeApi().browser.closeTab).toHaveBeenCalledWith({ tabId })

    usePluginStates().setEnabled('design-studio', true)
    await nextTick()
    await store.restore()
    expect(store.tabs.filter((tab) => !tab.chat).map(({ source }) => source)).toEqual([file])
    expect(store.tabs.some(({ id }) => id === chat)).toBe(true)
  })
})
