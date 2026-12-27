import { describe, expect, it, vi } from 'vitest'
import { workspaceFocus, type WorkspaceFocusServices } from '@src/renderer/src/frame/workspace-focus'

const element = () => ({ focus: vi.fn() }) as unknown as HTMLElement & { focus: ReturnType<typeof vi.fn> }

function setup(state: { fullscreen?: boolean; hidden?: boolean; overlaid?: boolean; alone?: boolean } = {}) {
  const inner = element()
  const pane = element()
  const calls: string[] = []
  const services = {
    paneElement: vi.fn((inside: boolean): HTMLElement | undefined => (inside ? inner : pane)),
    fullscreen: () => state.fullscreen ?? false,
    overviewHidden: () => state.hidden ?? state.fullscreen ?? false,
    overlaid: () => state.overlaid ?? false,
    alone: () => state.alone ?? false,
    restoreOverview: vi.fn(() => void calls.push('overview')),
    navigate: vi.fn(async (type: 'leave' | 'grid') => void calls.push('navigate:' + type)),
    closeDrawers: vi.fn(() => void calls.push('drawers')),
    rendered: async () => undefined
  } satisfies WorkspaceFocusServices
  return { focus: workspaceFocus(services), services, inner, pane, calls }
}

describe('workspaceFocus: nach der Schublade (infrastructure/24)', () => {
  it('gibt im Vollbild das Terminal oder die Vorschau des aktiven Feldes', () => {
    const { focus, inner, services } = setup({ fullscreen: true })
    expect(focus.focusWorkspace()).toBe(true)
    expect(inner.focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(services.restoreOverview).not.toHaveBeenCalled()
  })

  it('nimmt ohne Inneres das Feld selbst, aber nur allein im losen oder festen Tab', () => {
    const alone = setup({ fullscreen: true, alone: true })
    alone.services.paneElement.mockImplementation((inside) => (inside ? undefined : alone.pane))
    expect(alone.focus.focusWorkspace()).toBe(true)
    expect(alone.pane.focus).toHaveBeenCalled()

    const split = setup({ fullscreen: true })
    split.services.paneElement.mockImplementation((inside) => (inside ? undefined : split.pane))
    expect(split.focus.focusWorkspace()).toBe(false)
    expect(split.pane.focus).not.toHaveBeenCalled()
  })

  it('geht ohne Vollbild zurück ins Raster, eine Seite fokussiert sich selbst', () => {
    const grid = setup()
    expect(grid.focus.focusWorkspace()).toBe(true)
    expect(grid.services.restoreOverview).toHaveBeenCalled()
    expect(grid.inner.focus).not.toHaveBeenCalled()
    const page = setup({ hidden: true })
    expect(page.focus.focusWorkspace()).toBe(true)
    expect(page.services.restoreOverview).not.toHaveBeenCalled()
  })
})

describe('workspaceFocus: nach dem Wechsel und zurück (infrastructure/24)', () => {
  it('schließt nach einem Wechsel des Workspace die Schubladen und fokussiert das zuletzt aktive Feld', async () => {
    const { focus, inner, calls } = setup()
    await focus.focusActiveWorkspace()
    expect(calls).toEqual(['drawers'])
    expect(inner.focus).toHaveBeenCalled()
  })

  it('geht aus dem Vollbild zurück (der Workspace-Tab bleibt), verlässt sonst die Seite, und fokussiert das Raster, wenn es frei ist', async () => {
    const fromFull = setup({ fullscreen: true })
    await fromFull.focus.backToGrid()
    expect(fromFull.calls).toEqual(['navigate:leave'])

    const fromPage = setup()
    await fromPage.focus.backToGrid()
    expect(fromPage.calls).toEqual(['navigate:grid', 'overview'])

    const covered = setup({ overlaid: true })
    await covered.focus.backToGrid()
    expect(covered.calls).toEqual(['navigate:grid'])
  })
})
