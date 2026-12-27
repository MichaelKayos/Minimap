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

  it('ein Eintrag je Ordner vor der Antwort löscht die anderen Ordner nicht, er kommt hinzu', async () => {
    let answer: (values: ReturnType<typeof settingDefaults>) => void = () => {}
    api.settings.all.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const settings = useSettingsStore()
    settings.follow()
    settings.setEntry('sidebarTabs', '/b', 'explorer')
    settings.setEntry('sessionTreeGrouping', '/b', 'flat')
    expect(settings.values.sidebarTabs).toEqual({ '/b': 'explorer' })
    expect(api.settings.set).not.toHaveBeenCalled()
    answer({
      ...settingDefaults(),
      sidebarTabs: { '/a': 'inbox', '/b': 'sessions' },
      sessionTreeGrouping: { '/a': 'flat' }
    })
    await vi.waitFor(() => expect(settings.values.sidebarTabs).toEqual({ '/a': 'inbox', '/b': 'explorer' }))
    expect(settings.values.sessionTreeGrouping).toEqual({ '/a': 'flat', '/b': 'flat' })
    expect(api.settings.set).toHaveBeenCalledWith({ key: 'sidebarTabs', value: { '/a': 'inbox', '/b': 'explorer' } })
    expect(api.settings.set).toHaveBeenCalledWith({ key: 'sessionTreeGrouping', value: { '/a': 'flat', '/b': 'flat' } })
    // Nach der Antwort geht ein Eintrag gleich an den Hauptprozess, mit den übrigen Ordnern.
    settings.setEntry('sidebarTabs', '/c', 'features')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'sidebarTabs',
      value: { '/a': 'inbox', '/b': 'explorer', '/c': 'features' }
    })
  })

  it('`undefined` nimmt den Eintrag eines Ordners heraus, auch vor der Antwort', async () => {
    let answer: (values: ReturnType<typeof settingDefaults>) => void = () => {}
    api.settings.all.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const settings = useSettingsStore()
    settings.follow()
    settings.setEntry('ollamaFolderModels', '/b', undefined)
    settings.setEntry('ollamaFolderModels', '/c', 'qwen3:1.7b')
    answer({ ...settingDefaults(), ollamaFolderModels: { '/a': 'gemma3:1b', '/b': 'gemma3:1b' } })
    await vi.waitFor(() =>
      expect(api.settings.set).toHaveBeenCalledWith({
        key: 'ollamaFolderModels',
        value: { '/a': 'gemma3:1b', '/c': 'qwen3:1.7b' }
      })
    )
    settings.setEntry('ollamaFolderModels', '/a', undefined)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ollamaFolderModels', value: { '/c': 'qwen3:1.7b' } })
  })

  it('ein Eintrag je Ordner geht ohne Laden gleich an den Hauptprozess', () => {
    const settings = useSettingsStore()
    settings.setEntry('sidebarTabs', '/a', 'inbox')
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'sidebarTabs', value: { '/a': 'inbox' } })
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
