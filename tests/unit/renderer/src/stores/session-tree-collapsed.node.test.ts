import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useSessionTreeCollapsedStore } from '@src/renderer/src/stores/session-tree-collapsed'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { SESSION_TREE_COLLAPSED_MAX, settingDefaults } from '@src/shared/settings'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})
vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

describe('zugeklappte Zeilen des Session-Baums', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('sind ohne Wahl alle offen', async () => {
    const store = useSessionTreeCollapsedStore()
    useSettingsStore().follow()
    await Promise.resolve()
    expect([...store.collapsedOf('C:/a')]).toEqual([])
    expect([...store.collapsedOf(undefined)]).toEqual([])
  })

  it('bleiben je Umgebung erhalten und gehen an den Hauptprozess', () => {
    const store = useSessionTreeCollapsedStore()
    store.setCollapsed('C:/a', new Set(['f:export', 's:1']))
    store.setCollapsed('C:/b', new Set(['f:loose']))
    expect([...store.collapsedOf('C:/a')]).toEqual(['f:export', 's:1'])
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'sessionTreeCollapsed',
      value: { 'C:/a': ['f:export', 's:1'], 'C:/b': ['f:loose'] }
    })
  })

  it('lädt das Gemerkte nach dem Neustart; ohne Umgebung gilt die Wahl nur im Fenster', async () => {
    api.settings.all.mockResolvedValue({ ...settingDefaults(), sessionTreeCollapsed: { 'C:/a': ['f:export'] } })
    const store = useSessionTreeCollapsedStore()
    useSettingsStore().follow()
    await vi.waitFor(() => expect([...store.collapsedOf('C:/a')]).toEqual(['f:export']))
    store.setCollapsed(undefined, new Set(['f:loose']))
    expect([...store.collapsedOf(undefined)]).toEqual(['f:loose'])
    expect(api.settings.set).not.toHaveBeenCalled()
  })

  it('merkt sich höchstens die jüngsten Zeilen', () => {
    const store = useSessionTreeCollapsedStore()
    const keys = Array.from({ length: SESSION_TREE_COLLAPSED_MAX + 5 }, (_, index) => `s:${index}`)
    store.setCollapsed('C:/a', new Set(keys))
    const kept = [...store.collapsedOf('C:/a')]
    expect(kept).toHaveLength(SESSION_TREE_COLLAPSED_MAX)
    expect(kept[0]).toBe('s:5')
  })
})
