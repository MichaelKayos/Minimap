import { registeredArea, registeredPage } from '@tests/unit/renderer/src/frame/registered-area'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { settingDefaults, type SettingValues } from '@src/shared/settings'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})
vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

/** Folgen wie in der App: die Einstellungen für das Fenster, die Seitenleiste in einem Scope (architecture/100). */
function follow(sidebar: ReturnType<typeof useSidebarStore>) {
  const scope = effectScope()
  scope.run(() => {
    useSettingsStore().follow()
    sidebar.follow()
  })
  return scope
}

/** Was der Hauptprozess gemerkt hat. */
const stored = (values: Partial<SettingValues>) =>
  api.settings.all.mockResolvedValue({ ...settingDefaults(), ...values })

describe('Breite der Seitenleiste im Speicher der Oberfläche (session-baum-seitenleiste/42)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('window', { innerWidth: 1600, addEventListener: vi.fn(), removeEventListener: vi.fn() })
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('nimmt ohne gemerkte Breite (null) die Voreinstellung', async () => {
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.shown).toBe(252)
  })

  it('lädt die gemerkte Breite und folgt Änderungen', async () => {
    stored({ sidebarWidth: 320 })
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.width).toBe(320)
    api.emit('settings.changed', { key: 'sidebarWidth', value: 400 })
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.width).toBe(400)
  })

  it('folgt der Breite des Fensters und gibt den Zuhörer mit dem Scope frei (architecture/100)', () => {
    const sidebar = useSidebarStore()
    const scope = follow(sidebar)
    const [[type, listener]] = vi.mocked(window.addEventListener).mock.calls as [[string, () => void]]
    expect(type).toBe('resize')
    Object.assign(window, { innerWidth: 900 })
    listener()
    expect(sidebar.windowWidth).toBe(900)
    scope.stop()
    expect(window.removeEventListener).toHaveBeenCalledWith('resize', listener, {})
  })

  it('zeigt beim Ziehen die Vorschau und merkt erst beim Loslassen', () => {
    const sidebar = useSidebarStore()
    sidebar.preview(300)
    expect(sidebar.shown).toBe(300)
    expect(api.settings.set).not.toHaveBeenCalled()
    sidebar.save(310)
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'sidebarWidth', value: 310 })
  })

  it('fasst Tastenschritte zusammen und speichert einmal nach der Pause', () => {
    const sidebar = useSidebarStore()
    sidebar.saveSoon(268)
    sidebar.saveSoon(284)
    vi.advanceTimersByTime(399)
    expect(api.settings.set).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'sidebarWidth', value: 284 })
  })

  it('merkt rechte und linke Breite unabhängig', async () => {
    stored({ sidebarWidth: 280, rightSidebarWidth: 340 })
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.shown).toBe(280)
    expect(sidebar.right.shown).toBe(340)

    sidebar.right.preview(380)
    expect(sidebar.shown).toBe(280)
    expect(sidebar.right.shown).toBe(380)
    expect(api.settings.set).not.toHaveBeenCalled()
    sidebar.right.save(380)
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'rightSidebarWidth', value: 380 })
  })

  it('kürzt in einem schmalen Fenster nur die Anzeige', () => {
    vi.stubGlobal('window', { innerWidth: 500, addEventListener: vi.fn(), removeEventListener: vi.fn() })
    setActivePinia(createPinia())
    const sidebar = useSidebarStore()
    sidebar.preview(400)
    expect(sidebar.shown).toBe(250)
    expect(sidebar.width).toBe(400)
  })

  it('ist ohne gemerkten Stand offen, lädt den gemerkten und folgt anderen Fenstern (app-rahmen/31)', async () => {
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.collapsed).toBe(false)

    setActivePinia(createPinia())
    stored({ sidebarCollapsed: true })
    const again = useSidebarStore()
    follow(again)
    await vi.advanceTimersByTimeAsync(0)
    expect(again.collapsed).toBe(true)
    api.emit('settings.changed', { key: 'sidebarCollapsed', value: false })
    expect(again.collapsed).toBe(false)
  })

  it('eine Meldung vor der Antwort gewinnt gegen den gelesenen Stand', async () => {
    stored({ sidebarCollapsed: true })
    const sidebar = useSidebarStore()
    follow(sidebar)
    api.emit('settings.changed', { key: 'sidebarCollapsed', value: false })
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.collapsed).toBe(false)
  })

  it('merkt das Ein- und Ausklappen im Hauptprozess', () => {
    const sidebar = useSidebarStore()
    sidebar.setCollapsed(true)
    expect(sidebar.collapsed).toBe(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: true })
    sidebar.setCollapsed(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: false })
  })
  it('merkt den Bereich je Ordner über den Hauptprozess und lädt ihn nach dem Neustart (user-interface/07)', async () => {
    stored({ sidebarTabs: { '/projekte/a': 'sessions' } })
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    // Das frühere „sessions“ liest sich als Workspace, mit dem Session-Baum darin.
    expect(sidebar.areaOf('/projekte/a')).toBe('workspace')
    // Ohne gemerkten Bereich gilt jetzt Workspace (app-rahmen/65).
    expect(sidebar.areaOf('/projekte/b')).toBe('workspace')
    sidebar.setArea('/projekte/b', 'inbox')
    expect(sidebar.areaOf('/projekte/b')).toBe('inbox')
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({
      key: 'sidebarTabs',
      value: { '/projekte/a': 'sessions', '/projekte/b': 'inbox' }
    })
    // Derselbe Bereich noch einmal schreibt nichts.
    sidebar.setArea('/projekte/b', 'inbox')
    expect(api.settings.set).toHaveBeenCalledOnce()
    // Ein neuer Start: Der Hauptprozess liefert, was er gemerkt hat.
    setActivePinia(createPinia())
    stored({ sidebarTabs: { '/projekte/a': 'sessions', '/projekte/b': 'inbox' } })
    const restarted = useSidebarStore()
    follow(restarted)
    await vi.advanceTimersByTimeAsync(0)
    expect(restarted.areaOf('/projekte/b')).toBe('inbox')
    // Ist die Inbox abgeschaltet, zeigt der Ordner Workspace; gemerkt bleibt ihr Bereich (erweiterungen/08).
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { inbox: 'off' } }
    expect(restarted.areaOf('/projekte/b')).toBe('workspace')
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: {} }
    expect(restarted.areaOf('/projekte/b')).toBe('inbox')
    // Wählt man im Ordner mit dem früheren „sessions“ den Workspace, wird er so gemerkt.
    restarted.setArea('/projekte/a', 'workspace')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'sidebarTabs',
      value: { '/projekte/a': 'workspace', '/projekte/b': 'inbox' }
    })
  })
  it('setArea nimmt einen Namen: ein Bereich einer Erweiterung, die nicht läuft, oder ein unbekannter ändert nichts (erweiterungen/36)', async () => {
    stored({})
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.setArea('/projekte/a', registeredArea('studio').id)).toBe(true)
    expect(sidebar.areaOf('/projekte/a')).toBe('studio')
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { 'design-studio': 'off' } }
    expect(sidebar.setArea('/projekte/b', registeredArea('studio').id)).toBe(false)
    expect(sidebar.setArea('/projekte/b', 'gibt-es-nicht')).toBe(false)
    expect(sidebar.areaOf('/projekte/b')).toBe('workspace')
  })
  it('Arbeitsstände merken sich je Ordner: Ein Projekt wählt den Bereich, ein anderes behält seinen (M15, 53, D50)', async () => {
    stored({ sidebarTabs: { '/projekte/a': 'worktrees', '/projekte/b': registeredArea('studio').id } })
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    sidebar.setArea('/projekte/a', 'workContexts')
    expect(sidebar.areaOf('/projekte/a')).toBe('workContexts')
    expect(sidebar.areaOf('/projekte/b')).toBe('studio')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'sidebarTabs',
      value: { '/projekte/a': 'workContexts', '/projekte/b': 'studio' }
    })
  })
  it('die alten Werte der Reiter öffnen Dateien, Workspace (früher Sessions), Arbeitsstände (früher Worktrees) und Studio (Entscheidung 14, M15 74)', async () => {
    stored({
      sidebarTabs: {
        '/projekte/a': 'explorer',
        '/projekte/b': 'sessions',
        '/projekte/c': 'worktrees',
        '/projekte/d': registeredArea('studio').id
      }
    })
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    expect(['a', 'b', 'c', 'd'].map((name) => sidebar.areaOf(`/projekte/${name}`))).toEqual([
      'explorer',
      'workspace',
      'workContexts',
      'studio'
    ])
  })
  it('merkt das ausgeklappte Ribbon für alle Ordner, auch über einen Neustart (app-rahmen/65)', async () => {
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.ribbonExpanded).toBe(false)
    sidebar.setRibbonExpanded(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ribbonExpanded', value: true })
    setActivePinia(createPinia())
    stored({ ribbonExpanded: true })
    const restarted = useSidebarStore()
    follow(restarted)
    await vi.advanceTimersByTimeAsync(0)
    expect(restarted.ribbonExpanded).toBe(true)
  })
})

describe('Seitenleisten im Studio (design-studio/16, N6)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  const windowOf = (innerWidth: number) =>
    vi.stubGlobal('window', { innerWidth, addEventListener: vi.fn(), removeEventListener: vi.fn() })
  function toStudio() {
    const kind = registeredPage('studio')
    return useViewStore().navigate({ type: 'page', kind })
  }

  it('klappt die linke Leiste unter 1440 px ein, ohne die Einstellung zu überschreiben', async () => {
    windowOf(1280)
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.collapsed).toBe(false)
    await toStudio()
    expect(sidebar.collapsed).toBe(true)
    // Aufklappen und wieder Einklappen gilt nur für diesen Aufenthalt.
    sidebar.setCollapsed(false)
    expect(sidebar.collapsed).toBe(false)
    sidebar.setCollapsed(true)
    expect(api.settings.set).not.toHaveBeenCalledWith(expect.objectContaining({ key: 'sidebarCollapsed' }))
    await useViewStore().navigate({ type: 'grid' })
    expect(sidebar.collapsed).toBe(false)
    // Beim nächsten Besuch ist sie wieder eingeklappt.
    await toStudio()
    expect(sidebar.collapsed).toBe(true)
  })

  it('lässt die linke Leiste ab 1440 px, wie sie eingestellt ist', async () => {
    windowOf(1600)
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    await toStudio()
    expect(sidebar.collapsed).toBe(false)
    sidebar.setCollapsed(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sidebarCollapsed', value: true })
  })

  it('macht die rechte Leiste im Studio ohne gemerkte Breite 380 px breit', async () => {
    windowOf(1280)
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.right.shown).toBe(252)
    await toStudio()
    expect(sidebar.right.shown).toBe(380)
    await useViewStore().navigate({ type: 'grid' })
    expect(sidebar.right.shown).toBe(252)

    setActivePinia(createPinia())
    stored({ rightSidebarWidth: 300 })
    const again = useSidebarStore()
    follow(again)
    await vi.advanceTimersByTimeAsync(0)
    await toStudio()
    expect(again.right.shown).toBe(300)
  })
})
