import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../builders'
import { planGo } from '@src/renderer/src/frame/go-commands'
import { useGoCommands } from '@src/renderer/src/composables/use-go-commands'
import { useAppCommandsStore } from '@src/renderer/src/stores/app-commands'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { liveText } from '@src/renderer/src/composables/use-announcer'

vi.mock('@src/renderer/src/frame/go-commands', async (original) => {
  const actual = await original<typeof import('@src/renderer/src/frame/go-commands')>()
  return { ...actual, planGo: vi.fn() }
})

// Die Tasten der Tabs hängen am Fenster (`use-tab-keys.test.ts`); hier nur die Schritte.
vi.mock('@src/renderer/src/composables/use-tab-keys', () => ({ useTabKeys: vi.fn() }))

type Plan = ReturnType<typeof planGo>

describe('useGoCommands: führt den Schritt aus planGo aus', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(planGo).mockReset()
  })

  function setup(plan: Plan) {
    vi.mocked(planGo).mockReturnValue(plan)
    const context = {
      backToGrid: vi.fn().mockResolvedValue(undefined),
      showArea: vi.fn().mockResolvedValue(undefined),
      reveal: vi.fn(),
      sessions: () => [],
      currentId: () => undefined
    }
    const drag = useDragStore()
    const closePicker = vi.spyOn(drag, 'closePicker')
    return { context, closePicker, handlers: useGoCommands(context) }
  }

  it('tut nichts, wenn der Plan nichts nennt', () => {
    const { context, closePicker, handlers } = setup({ do: 'nothing' })
    handlers['go-backToGrid']()
    expect(context.backToGrid).not.toHaveBeenCalled()
    expect(closePicker).not.toHaveBeenCalled()
  })

  it('schließt die Auswahl und geht zurück ins Raster', () => {
    const { context, closePicker, handlers } = setup({ do: 'backToGrid' })
    handlers['go-backToGrid']()
    expect(closePicker).toHaveBeenCalled()
    expect(context.backToGrid).toHaveBeenCalled()
  })

  it('wählt den Ribbon-Bereich mit dem, was der Plan nennt, und schließt die Auswahl (app-rahmen/65)', () => {
    const { context, closePicker, handlers } = setup({ do: 'area', area: 'features', overview: true, focus: false })
    handlers['go-backToGrid']()
    expect(closePicker).toHaveBeenCalled()
    expect(context.showArea).toHaveBeenCalledWith('features', { overview: true, focus: false })
  })

  it('Dateien: der Bereich mit dem Fokus im Baum', () => {
    const { context, handlers } = setup({ do: 'area', area: 'explorer', overview: false, focus: true })
    handlers['go-backToGrid']()
    expect(context.showArea).toHaveBeenCalledWith('explorer', { overview: false, focus: true })
  })

  it('Sessions: der Workspace mit dem Fokus im Abschnitt Sessions', () => {
    const { context, handlers } = setup({
      do: 'area',
      area: 'workspace',
      overview: false,
      focus: true,
      section: 'sessions'
    })
    handlers['go-sessions']()
    expect(context.showArea).toHaveBeenCalledExactlyOnceWith('workspace', {
      overview: false,
      focus: true,
      section: 'sessions'
    })
  })

  it('öffnet die Session und deckt sie im Baum auf', () => {
    const next = session({ id: 's7' })
    const { context, handlers } = setup({ do: 'openSession', session: next })
    const openSession = vi.spyOn(useSessionPanesStore(), 'openSession').mockResolvedValue()
    handlers['go-backToGrid']()
    expect(openSession).toHaveBeenCalledWith(next)
    expect(context.reveal).toHaveBeenCalledWith('s7')
  })

  it('zeigt den Hinweis statt einer Aktion', () => {
    const { handlers } = setup({ do: 'notice', notice: 'noneNeedsYou' })
    const showNotice = vi.spyOn(useNoticesStore(), 'showNotice')
    handlers['go-backToGrid']()
    expect(showNotice).toHaveBeenCalledWith(useMessages().value.environment.view.noneNeedsYou)
  })

  it('schließt das aktive Feld wie sein ✕', () => {
    const { handlers } = setup({ do: 'pane', action: 'close' })
    const closePane = vi.spyOn(useViewPanesStore(), 'closePane').mockResolvedValue()
    handlers['go-closePane']()
    expect(closePane).toHaveBeenCalledWith(useViewStore().activePane)
  })

  it('führt die Aktion am aktiven Feld aus', () => {
    const { handlers } = setup({ do: 'pane', action: 'maximize' })
    const toggleMaximized = vi.spyOn(useViewPanesStore(), 'toggleMaximized').mockImplementation(() => {})
    handlers['go-maximize']()
    expect(toggleMaximized).toHaveBeenCalled()
  })

  it('Mod+W schließt den vorderen Tab mit denselben Rückfragen wie ✕ (app-rahmen/98)', async () => {
    const viewTabs = useViewTabsStore()
    await viewTabs.newWorkspaceTab()
    const { handlers } = setup({ do: 'tab', action: 'close' })
    const closeTab = vi.spyOn(viewTabs, 'closeTab').mockResolvedValue(true)
    handlers['go-closeTab']()
    expect(closeTab).toHaveBeenCalledWith(viewTabs.frontTab!.id)
  })

  it('Mod+W am letzten Tab schließt das Fenster wie sein ✕ (ADR 0025)', () => {
    const { handlers } = setup({ do: 'tab', action: 'close' })
    const run = vi.spyOn(useAppCommandsStore(), 'run').mockImplementation(() => {})
    const closeTab = vi.spyOn(useViewTabsStore(), 'closeTab')
    handlers['go-closeTab']()
    expect(run).toHaveBeenCalledExactlyOnceWith('window-close')
    expect(closeTab).not.toHaveBeenCalled()
  })

  it('Strg+Tab zeigt den nächsten Tab, im Kreis; Mod+T öffnet einen Workspace-Tab', async () => {
    const viewTabs = useViewTabsStore()
    const first = viewTabs.frontTab!.id
    await viewTabs.newWorkspaceTab()
    const { handlers } = setup({ do: 'tab', action: 'next' })
    const showTab = vi.spyOn(viewTabs, 'showTab').mockResolvedValue(true)
    handlers['go-nextTab']()
    expect(showTab).toHaveBeenCalledWith(first)
    vi.mocked(planGo).mockReturnValue({ do: 'tab', action: 'new' })
    const newWorkspaceTab = vi.spyOn(viewTabs, 'newWorkspaceTab').mockResolvedValue(true)
    handlers['go-newTab']()
    expect(newWorkspaceTab).toHaveBeenCalledOnce()
  })

  it('verschiebt den vorderen Tab um eine Stelle (app-rahmen/99)', async () => {
    const viewTabs = useViewTabsStore()
    const first = viewTabs.frontTab!.id
    await viewTabs.newWorkspaceTab()
    const { handlers } = setup({ do: 'tab', action: { move: -1 } })
    handlers['go-moveTabLeft']()
    expect(viewTabs.tabList[1]!.id).toBe(first)
    expect(liveText.value).toBe('Verschoben: Tab 1 von 2')
  })

  it('am Rand verschiebt es nichts und sagt nichts an (app-rahmen/99)', async () => {
    const viewTabs = useViewTabsStore()
    await viewTabs.newWorkspaceTab()
    liveText.value = ''
    const { handlers } = setup({ do: 'tab', action: { move: 1 } })
    handlers['go-moveTabRight']()
    expect(liveText.value).toBe('')
  })
})
