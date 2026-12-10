import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useSidebarStore } from '../../../../../src/renderer/src/stores/sidebar'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})
vi.mock('../../../../../src/renderer/src/shell/report-error', () => ({ reportError: vi.fn() }))

describe('Breite der Seitenleiste im Speicher der Oberfläche (session-baum-seitenleiste/42)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('window', { innerWidth: 1600, addEventListener: vi.fn() })
    setActivePinia(createPinia())
    api.app.sidebarWidth.mockReset().mockResolvedValue(null)
    api.app.setSidebarWidth.mockReset()
    api.app.onSidebarWidthChanged.mockReset()
    api.app.sidebarCollapsed.mockReset().mockResolvedValue(false)
    api.app.setSidebarCollapsed.mockReset()
    api.app.onSidebarCollapsedChanged.mockReset()
    api.app.sidebarTabs.mockReset().mockResolvedValue({})
    api.app.setSidebarTab.mockReset()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('nimmt ohne gemerkte Breite (null) die Voreinstellung', async () => {
    const sidebar = useSidebarStore()
    sidebar.follow()
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.shown).toBe(252)
  })

  it('lädt die gemerkte Breite und folgt Änderungen', async () => {
    api.app.sidebarWidth.mockResolvedValue(320)
    const sidebar = useSidebarStore()
    sidebar.follow()
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.width).toBe(320)
    api.app.onSidebarWidthChanged.mock.calls[0]![0](400)
    expect(sidebar.width).toBe(400)
  })

  it('zeigt beim Ziehen die Vorschau und merkt erst beim Loslassen', () => {
    const sidebar = useSidebarStore()
    sidebar.preview(300)
    expect(sidebar.shown).toBe(300)
    expect(api.app.setSidebarWidth).not.toHaveBeenCalled()
    sidebar.save(310)
    expect(api.app.setSidebarWidth).toHaveBeenCalledExactlyOnceWith(310)
  })

  it('fasst Tastenschritte zusammen und speichert einmal nach der Pause', () => {
    const sidebar = useSidebarStore()
    sidebar.saveSoon(268)
    sidebar.saveSoon(284)
    vi.advanceTimersByTime(399)
    expect(api.app.setSidebarWidth).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(api.app.setSidebarWidth).toHaveBeenCalledExactlyOnceWith(284)
  })

  it('kürzt in einem schmalen Fenster nur die Anzeige', () => {
    vi.stubGlobal('window', { innerWidth: 500, addEventListener: vi.fn() })
    setActivePinia(createPinia())
    const sidebar = useSidebarStore()
    sidebar.preview(400)
    expect(sidebar.shown).toBe(250)
    expect(sidebar.width).toBe(400)
  })

  it('ist ohne gemerkten Stand offen, lädt den gemerkten und folgt anderen Fenstern (app-rahmen/31)', async () => {
    const sidebar = useSidebarStore()
    sidebar.follow()
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.collapsed).toBe(false)

    setActivePinia(createPinia())
    api.app.sidebarCollapsed.mockResolvedValue(true)
    const again = useSidebarStore()
    again.follow()
    await vi.advanceTimersByTimeAsync(0)
    expect(again.collapsed).toBe(true)
    api.app.onSidebarCollapsedChanged.mock.calls.at(-1)![0](false)
    expect(again.collapsed).toBe(false)
  })

  it('eine Meldung vor der Antwort gewinnt gegen den gelesenen Stand', async () => {
    api.app.sidebarCollapsed.mockResolvedValue(true)
    const sidebar = useSidebarStore()
    sidebar.follow()
    api.app.onSidebarCollapsedChanged.mock.calls[0]![0](false)
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.collapsed).toBe(false)
  })

  it('merkt das Ein- und Ausklappen im Hauptprozess', () => {
    const sidebar = useSidebarStore()
    sidebar.setCollapsed(true)
    expect(sidebar.collapsed).toBe(true)
    expect(api.app.setSidebarCollapsed).toHaveBeenLastCalledWith(true)
    sidebar.setCollapsed(false)
    expect(api.app.setSidebarCollapsed).toHaveBeenLastCalledWith(false)
  })
  it('merkt den Reiter je Ordner über den Hauptprozess und lädt ihn nach dem Neustart (technik/144)', async () => {
    api.app.sidebarTabs.mockResolvedValue({ '/projekte/a': 'sessions' })
    const sidebar = useSidebarStore()
    sidebar.follow()
    await vi.advanceTimersByTimeAsync(0)
    expect(sidebar.tabOf('/projekte/a')).toBe('sessions')
    expect(sidebar.tabOf('/projekte/b')).toBe('explorer')
    sidebar.setTab('/projekte/b', 'sessions')
    expect(sidebar.tabOf('/projekte/b')).toBe('sessions')
    expect(api.app.setSidebarTab).toHaveBeenCalledExactlyOnceWith({ folder: '/projekte/b', tab: 'sessions' })
    // Ein neuer Start: Der Hauptprozess liefert, was er gemerkt hat.
    setActivePinia(createPinia())
    api.app.sidebarTabs.mockResolvedValue({ '/projekte/a': 'sessions', '/projekte/b': 'sessions' })
    const restarted = useSidebarStore()
    restarted.follow()
    await vi.advanceTimersByTimeAsync(0)
    expect(restarted.tabOf('/projekte/b')).toBe('sessions')
  })
  it('merkt auch den Reiter „Worktrees“ (worktree-management/09)', () => {
    const sidebar = useSidebarStore()
    sidebar.setTab('/projekte/c', 'worktrees')
    expect(sidebar.tabOf('/projekte/c')).toBe('worktrees')
  })
})
