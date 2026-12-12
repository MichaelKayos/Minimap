import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { settingDefaults, type SettingValues } from '@src/shared/settings'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})
vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

/** Folgen wie in der App: die Einstellungen für das Fenster, die Seitenleiste in einem Scope (technik/179). */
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

  it('folgt der Breite des Fensters und gibt den Zuhörer mit dem Scope frei (technik/179)', () => {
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
  it('merkt den Reiter je Ordner über den Hauptprozess und lädt ihn nach dem Neustart (technik/144)', async () => {
    stored({ sidebarTabs: { '/projekte/a': 'sessions' } })
    const sidebar = useSidebarStore()
    follow(sidebar)
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.tabOf('/projekte/a')).toBe('sessions')
    expect(sidebar.tabOf('/projekte/b')).toBe('explorer')
    sidebar.setTab('/projekte/b', 'sessions')
    expect(sidebar.tabOf('/projekte/b')).toBe('sessions')
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({
      key: 'sidebarTabs',
      value: { '/projekte/a': 'sessions', '/projekte/b': 'sessions' }
    })
    // Ein neuer Start: Der Hauptprozess liefert, was er gemerkt hat.
    setActivePinia(createPinia())
    stored({ sidebarTabs: { '/projekte/a': 'sessions', '/projekte/b': 'sessions' } })
    const restarted = useSidebarStore()
    follow(restarted)
    await vi.advanceTimersByTimeAsync(0)
    expect(restarted.tabOf('/projekte/b')).toBe('sessions')
  })
  it('merkt auch den Reiter „Worktrees“ (worktree-management/09)', () => {
    const sidebar = useSidebarStore()
    sidebar.setTab('/projekte/c', 'worktrees')
    expect(sidebar.tabOf('/projekte/c')).toBe('worktrees')
  })
})
