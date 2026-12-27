import { registeredArea } from '@tests/unit/renderer/src/frame/registered-area'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useRibbonAreas } from '@src/renderer/src/composables/use-ribbon-areas'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkspaceLibraryStore } from '@src/renderer/src/stores/workspace-library'

const folder = '/projekte/demo'

describe('useRibbonAreas: Bereiche wählen (app-rahmen/65)', () => {
  beforeEach(() => setActivePinia(createPinia()))

  function setup() {
    const context = {
      folder: () => folder,
      reveal: vi.fn().mockResolvedValue(undefined),
      toggle: vi.fn().mockResolvedValue(undefined),
      focusPanel: vi.fn().mockResolvedValue(undefined)
    }
    const navigate = vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(true)
    return { context, navigate, areas: useRibbonAreas(context) }
  }

  it('ein anderer Bereich im Ribbon: wählt ihn, klappt die Seitenleiste aus und zeigt seine Übersicht', async () => {
    const { context, navigate, areas } = setup()
    await areas.choose('inbox')
    expect(useSidebarStore().areaOf(folder)).toBe('inbox')
    expect(navigate).toHaveBeenCalledWith({ type: 'page', kind: 'inbox' })
    // Über das Ribbon geöffnet: Im schmalen Fenster kehrt der Fokus beim Schließen dorthin zurück (app-rahmen/68).
    expect(context.reveal).toHaveBeenCalledWith('ribbon')
    expect(context.focusPanel).not.toHaveBeenCalled()
  })

  it.each(['features', 'inbox', 'workflows', registeredArea('whiteboards').id, registeredArea('studio').id] as const)(
    'schmal mit offener Schublade: „%s“ zeigt seine Übersicht, ohne die Schublade zu schließen (app-rahmen/68)',
    async (area) => {
      const { context, areas } = setup()
      const drawer = useDrawerStore()
      drawer.narrow = true
      drawer.show('ribbon')
      await areas.choose(area)
      expect(drawer.open).toBe(true)
      expect(drawer.focusWorkspace).toBe(false)
      expect(context.reveal).toHaveBeenCalledWith('ribbon')
      // Danach schließt eine Aktion die Schublade wieder wie gewohnt.
      drawer.close()
      expect(drawer.open).toBe(false)
    }
  )

  it('Dateien und Worktrees haben keine Übersicht: der Hauptbereich bleibt', async () => {
    const { context, navigate, areas } = setup()
    await areas.choose('explorer')
    expect(useSidebarStore().areaOf(folder)).toBe('explorer')
    expect(navigate).not.toHaveBeenCalled()
    expect(context.reveal).toHaveBeenCalled()
  })

  it('der gewählte Bereich klappt die Seitenleiste ein und aus, schmal die Schublade (Entscheidung 4, app-rahmen/68)', async () => {
    const { context, navigate, areas } = setup()
    useSidebarStore().setArea(folder, 'workspace')
    await areas.choose('workspace')
    expect(context.toggle).toHaveBeenCalledOnce()
    expect(context.reveal).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it.each([
    ['workflows', { type: 'workflows' }],
    [registeredArea('whiteboards').id, { type: 'page', kind: 'whiteboards' }],
    [registeredArea('studio').id, { type: 'page', kind: 'studio' }]
  ] as const)('die Übersicht von „%s“', async (area, steps) => {
    const { navigate, areas } = setup()
    await areas.choose(area)
    expect(navigate).toHaveBeenCalledWith(steps)
  })

  it('Feature Backlog und Workspace öffnen ihre Seite', async () => {
    const { areas } = setup()
    const showFeatures = vi.spyOn(useWorkflowNavigationStore(), 'showFeatures').mockImplementation(() => {})
    const openActive = vi
      .spyOn(useWorkspaceLibraryStore(), 'openActive')
      .mockResolvedValue({ ok: false, reason: 'cancelled' })
    await areas.choose('features')
    expect(showFeatures).toHaveBeenCalled()
    await areas.choose('workspace')
    expect(openActive).toHaveBeenCalled()
  })

  it('„Gehe zu“: der Fokus in den Baum klappt die Seitenleiste aus; nur die Seite lässt sie, wie sie ist', async () => {
    const { context, navigate, areas } = setup()
    await areas.show('explorer', { overview: false, focus: true })
    expect(useSidebarStore().areaOf(folder)).toBe('explorer')
    expect(context.reveal).toHaveBeenCalledExactlyOnceWith()
    expect(context.focusPanel).toHaveBeenCalledOnce()
    await areas.show('inbox', { overview: true, focus: false })
    expect(navigate).toHaveBeenCalledWith({ type: 'page', kind: 'inbox' })
    expect(context.reveal).toHaveBeenCalledOnce()
  })

  it('„Gehe zu › Worktrees“: Arbeitsstände ohne ihre Übersicht, der Fokus in die Gruppe Worktrees (M15, 74)', async () => {
    const { context, navigate, areas } = setup()
    await areas.show('workContexts', { overview: false, focus: true, section: 'worktrees' })
    expect(useSidebarStore().areaOf(folder)).toBe('workContexts')
    expect(navigate).not.toHaveBeenCalled()
    expect(context.reveal).toHaveBeenCalledExactlyOnceWith()
    expect(context.focusPanel).toHaveBeenCalledExactlyOnceWith('worktrees')
  })

  it('„Gehe zu › Sessions“ wählt den Workspace, klappt aus und bringt den Fokus in den Session-Baum', async () => {
    const { context, navigate, areas } = setup()
    useSidebarStore().setArea(folder, 'explorer')
    await areas.show('workspace', { overview: false, focus: true, section: 'sessions' })
    expect(useSidebarStore().areaOf(folder)).toBe('workspace')
    // Die Seite im Hauptbereich bleibt (Entscheidung 16).
    expect(navigate).not.toHaveBeenCalled()
    expect(context.reveal).toHaveBeenCalledExactlyOnceWith()
    expect(context.focusPanel).toHaveBeenCalledExactlyOnceWith('sessions')
  })

  it('verweigert die Navigation (etwa eine Canvas mit Änderungen), bleibt der alte Bereich gewählt', async () => {
    const { context, navigate, areas } = setup()
    useSidebarStore().setArea(folder, 'features')
    navigate.mockResolvedValue(false)
    await areas.choose('inbox')
    expect(useSidebarStore().areaOf(folder)).toBe('features')
    expect(context.reveal).not.toHaveBeenCalled()
    navigate.mockResolvedValue(true)
    await areas.choose('inbox')
    expect(useSidebarStore().areaOf(folder)).toBe('inbox')
  })

  it('verweigert das Verlassen der Seite Einstellungen, bleibt der alte Bereich gewählt', async () => {
    const { navigate, areas } = setup()
    useSidebarStore().setArea(folder, 'features')
    vi.spyOn(useViewStore(), 'page', 'get').mockReturnValue('settings')
    navigate.mockResolvedValue(false)
    await areas.choose('explorer')
    expect(useSidebarStore().areaOf(folder)).toBe('features')
  })
})
