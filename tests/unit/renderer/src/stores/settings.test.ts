import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { reportError } from '@src/renderer/src/errors/report-error'
import { settingDefaults } from '@src/shared/settings'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  vi.mocked(reportError).mockClear()
})

describe('Store der Einstellungen (app-rahmen/50)', () => {
  it('hat bis zur Antwort die Vorgaben der Liste', () => {
    expect(useSettingsStore().values).toEqual(settingDefaults())
  })

  it('übernimmt die Antwort; was vorher gesetzt oder gemeldet wurde, ist neuer und bleibt', async () => {
    let answer: (values: ReturnType<typeof settingDefaults>) => void = () => {}
    api.settings.all.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const settings = useSettingsStore()
    settings.follow()
    settings.set('workflowLayout', 'list')
    api.emit('settings.changed', { key: 'sidebarWidth', value: 300 })
    answer({ ...settingDefaults(), workflowLayout: 'board', sidebarWidth: 260, autoSave: true })
    await vi.waitFor(() => expect(settings.values.autoSave).toBe(true))
    expect(settings.values.workflowLayout).toBe('list')
    expect(settings.values.sidebarWidth).toBe(300)
  })

  it('schickt jedes Setzen an den Hauptprozess und zeigt es sofort', () => {
    const settings = useSettingsStore()
    settings.set('sidebarCollapsed', true)
    expect(settings.values.sidebarCollapsed).toBe(true)
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'sidebarCollapsed', value: true })
  })

  it('meldet einen Fehler beim Lesen und behält die Vorgaben', async () => {
    api.settings.all.mockRejectedValue(new Error('weg'))
    const settings = useSettingsStore()
    settings.follow()
    await vi.waitFor(() => expect(reportError).toHaveBeenCalledOnce())
    expect(settings.values).toEqual(settingDefaults())
  })
})
it('übernimmt die bevorzugte Session-Art aus dem anderen Fenster', () => {
  const settings = useSettingsStore()
  settings.follow()
  expect(settings.values.preferredSessionKind).toBe('terminal')
  api.emit('settings.changed', { key: 'preferredSessionKind', value: 'native' })
  expect(settings.values.preferredSessionKind).toBe('native')
})
