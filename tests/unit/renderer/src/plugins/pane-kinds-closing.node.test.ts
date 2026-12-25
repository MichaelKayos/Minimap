/**
 * Felder einer Nutzer-Erweiterung mit Inhaltsart (erweiterungen/24, Kriterium 2): Geht sie aus, schließen sie mit dem
 * Hinweis als Wort wie bei der Canvas; schlägt sie fehl, bleiben sie offen und zeigen Text.
 */
import probe from '@fixtures/erweiterungen/ansicht-probe/extension.json'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { contract } from '@src/shared/contract'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { pluginWindowCommands } from '@src/renderer/src/plugins'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { useUserExtensionsStore } from '@src/renderer/src/stores/user-extensions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { fakeApi } from '../../../api-module'

const loadBundle = vi.hoisted(() => vi.fn<(url: string) => Promise<unknown>>())
vi.mock('@src/renderer/src/extensions/load-bundle', () => ({ loadBundle }))

beforeEach(() => {
  setActivePinia(createPinia())
  loadBundle.mockReset()
  const api = fakeApi()
  api.answer(contract.userExtensions.list, () => [
    { id: 'ansicht-probe', place: 'user', state: { kind: 'ready' }, manifest: probe }
  ])
  api.answer(contract.extensionApi.settings, () => ({ app: {}, folder: {} }))
})

async function withOpenCount() {
  const view = useViewStore()
  const viewOpen = useViewOpenStore()
  const viewTabs = useViewTabsStore()
  const owner = effectScope()
  owner.run(() => pluginWindowCommands())
  await useUserExtensionsStore().load()
  await nextTick()
  await viewOpen.showFile('stand.count')
  await viewOpen.showFileBeside('notizen.md')
  await vi.waitFor(() => expect(viewTabs.paneOfFile('stand.count')).toBeDefined())
  return { view, owner }
}

describe('Felder einer Nutzer-Erweiterung beim Ausgehen (erweiterungen/24)', () => {
  it('aus: das Feld ihrer Datei schließt mit „Ansicht-Probe ist aus: Felder geschlossen“, andere bleiben', async () => {
    const { owner } = await withOpenCount()
    usePluginStates().setEnabled('ansicht-probe', false)
    await nextTick()
    await vi.waitFor(() => expect(useViewTabsStore().paneOfFile('stand.count')).toBeUndefined())
    expect(useViewTabsStore().paneOfFile('notizen.md')).toBeDefined()
    expect(useNoticesStore().notice?.text).toBe('Ansicht-Probe ist aus: Felder geschlossen')
    owner.stop()
  })

  it('fehlgeschlagen: das Feld bleibt offen, ohne Hinweis, und zeigt Text', async () => {
    loadBundle.mockResolvedValue({ default: {} })
    const { owner } = await withOpenCount()
    const slots = usePluginSlotsStore()
    await slots.paneKindView('stand.count')?.load()
    await vi.waitFor(() => expect(useUserExtensionsStore().failureOf('ansicht-probe')).toBe('load-failed'))
    await nextTick()
    expect(useViewTabsStore().paneOfFile('stand.count')).toBeDefined()
    expect(useNoticesStore().notice).toBeUndefined()
    expect(slots.paneKindView('stand.count')).toBeUndefined()
    owner.stop()
  })
})
