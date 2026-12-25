import type { RibbonArea } from '../../../shared/ribbon-areas'
import type { GoCommand } from '../../../shared/app-menu-commands'
import type { Session } from '../../../shared/session'
import { goHandlers, planGo, type AreaSection, type PaneAction } from '../frame/go-commands'
import { planTab, type TabAction, type TabStep } from '../frame/tab-keys'
import { canOpen } from '../sessions/session-facts'
import { useAppCommandsStore } from '../stores/app-commands'
import { useDragStore } from '../stores/drag'
import { useNoticesStore } from '../stores/notices'
import { useOverlaysStore } from '../stores/overlays'
import { useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { useViewTabsStore } from '../stores/view-tabs'
import { useViewPanesStore } from '../stores/view-panes'
import { announce } from './use-announcer'
import { useMessages } from './use-i18n'
import { useTabKeys } from './use-tab-keys'
import { useOpenSession, useSidebarActions } from './use-sidebar-actions'
import type { SessionId } from '../../../shared/brands'

/** Der Schritt, den `planGo` nennt. */
type GoPlan = ReturnType<typeof planGo>

/** Je Schritt ein Handler, der genau seinen Plan bekommt. */
type PlanHandlers = { [Do in GoPlan['do']]: (plan: Extract<GoPlan, { do: Do }>) => void }

/** Was „Gehe zu“ von der Umgebung braucht: Raster, Seitenleiste und die Sessions der Kacheln. */
interface GoContext {
  /** Zurück ins Raster bzw. dorthin, wo das Vollbild geöffnet wurde; mit dem Fokus dort. */
  backToGrid(): Promise<void>
  /** Wählt einen Ribbon-Bereich und zeigt, was der Plan nennt (`use-ribbon-areas.ts`). */
  showArea(area: RibbonArea, step: { overview: boolean; focus: boolean; section?: AreaSection }): Promise<unknown>
  /** Deckt die Session im Session-Baum auf. */
  reveal(sessionId: SessionId): void
  /** Die Sessions der Kacheln in der Folge des Rasters. */
  sessions(): Session[]
  /** Die Session des aktiven Feldes. */
  currentId(): string | undefined
}

/**
 * Die Einträge unter „Gehe zu“, auch über ihr Kürzel aus dem Terminal (`go-commands.ts`,
 * app-rahmen/51): `planGo` entscheidet, hier wird es ausgeführt. Gibt die Tabelle der Handler zurück.
 */
export function useGoCommands(context: GoContext): ReturnType<typeof goHandlers> {
  const openSession = useOpenSession()
  const mainView = useViewStore()
  const mainViewPanes = useViewPanesStore()
  const mainViewTabs = useViewTabsStore()
  const terminals = useTerminalsStore()
  const drag = useDragStore()
  const overlays = useOverlaysStore()
  const notices = useNoticesStore()
  const t = useMessages()
  const actions = useSidebarActions()
  const appCommands = useAppCommandsStore()

  /** Teilen, Vergrößern, Schließen und Nachbarfeld wählen am aktiven Feld (aus `planGo`). */
  function goInPane(action: PaneAction): void {
    if (action === 'maximize') return mainViewPanes.toggleMaximized()
    if (action === 'close') return void terminals.closePane(mainView.activePane)
    if ('focus' in action) return mainViewPanes.activateNeighbour(action.focus)
    // Das neue Feld ist leer und aktiv; es zeigt „Session wählen“, „Neue Session“ und „Datei wählen“.
    drag.closePicker()
    mainViewPanes.splitPane(action.split)
  }

  /** Je Schritt an den Tabs sein Handler (app-rahmen/98). */
  const tabSteps: { [Do in TabStep['do']]: (step: Extract<TabStep, { do: Do }>) => void } = {
    nothing: () => {},
    show: ({ tab }) => void mainViewTabs.showTab(tab),
    new: () => void mainViewTabs.newWorkspaceTab(),
    // Mit denselben Rückfragen wie ✕ (`closeTab`).
    close: ({ tab }) => void mainViewTabs.closeTab(tab),
    // Am letzten Tab das Fenster wie sein ✕: Der Hauptprozess fragt und verbirgt es (ADR 0025, ADR 0049).
    closeWindow: () => appCommands.run('window-close'),
    // Die neue Stelle sagt die App an (app-rahmen/99); kein Schritt im Verlauf, keine andere Ansicht.
    move: ({ tab, to }) => {
      mainViewTabs.moveTab(tab, to)
      announce(t.value.tabs.moved(to + 1, mainViewTabs.tabList.length))
    }
  }

  /** In der Folge der Leiste (`planTab`). */
  function goInTab(action: TabAction): void {
    const step = planTab(
      action,
      mainViewTabs.tabList.map(({ id }) => id),
      mainViewTabs.frontTab?.id
    )
    ;(tabSteps[step.do] as (step: TabStep) => void)(step)
  }

  /** Je Schritt aus `planGo` sein Handler; eine Tabelle statt einer Weiche (CRAP-Grenze). */
  const run: PlanHandlers = {
    nothing: () => {},
    backToGrid: () => {
      drag.closePicker()
      void context.backToGrid()
    },
    area: ({ area, overview, focus, section }) => {
      // Auch aus dem Vollbild; die Anordnung bleibt dahinter behalten und fragt nichts.
      drag.closePicker()
      void context.showArea(area, { overview, focus, ...(section && { section }) })
    },
    // „Gehe zu → Einstellungen“ und Strg+, (Cmd+,): die Seite mit dem Fokus im Filter (app-rahmen/84).
    settings: () => void actions.settings(undefined, { filter: true }),
    openSession: (plan) => {
      // „Nächste Session, die dich braucht“: öffnen und im Baum aufdecken.
      openSession(plan.session)
      context.reveal(plan.session.id)
    },
    // „Nächste Session, die dich braucht“ und „Rechts teilen“ ohne Anordnung: ein Hinweis.
    notice: (plan) => notices.showNotice(t.value.environment.view[plan.notice]),
    pane: (plan) => goInPane(plan.action),
    tab: (plan) => goInTab(plan.action)
  }

  function goTo(command: GoCommand): void {
    const plan = planGo(command, {
      covered: overlays.has('dialog', 'search'),
      hasLayout: !!mainView.layout,
      multiplePanes: mainView.isSplit,
      closablePane: mainViewPanes.canClosePane(mainView.activePane),
      sessions: context.sessions(),
      currentId: context.currentId(),
      canOpen
    })
    // Die Tabelle ist je Schritt typisiert; TypeScript verbindet `run[plan.do]` nicht mit `plan`.
    ;(run[plan.do] as (plan: GoPlan) => void)(plan)
  }

  // Mod+1 bis 8 haben keinen Befehl; die übrigen Tasten der Tabs gehen wie das Menü über `planGo`.
  useTabKeys((key) => ('index' in key ? goInTab({ index: key.index }) : goTo(key.command)))

  return goHandlers(goTo)
}
