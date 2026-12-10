import type { SidebarTab } from '../../../shared/contract/app'
import type { GoCommand } from '../../../shared/app-menu-commands'
import type { Session } from '../../../shared/session'
import { goHandlers, planGo, type PaneAction } from '../frame/go-commands'
import { canOpen } from '../sessions/session-facts'
import { useDragStore } from '../stores/drag'
import { useNoticesStore } from '../stores/notices'
import { useOverlaysStore } from '../stores/overlays'
import { useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useMessages } from './use-i18n'
import { useOpenSession } from './use-sidebar-actions'
import type { SessionId } from '../../../shared/brands'

/** Was „Gehe zu“ von der Umgebung braucht: Raster, Seitenleiste und die Sessions der Kacheln. */
interface GoContext {
  /** Zurück ins Raster bzw. dorthin, wo das Vollbild geöffnet wurde; mit dem Fokus dort. */
  backToGrid(): Promise<void>
  /** Der Reiter der Seitenleiste, mit dem Fokus in seinem Baum. */
  showSidebarTab(tab: SidebarTab): Promise<void>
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
  const terminals = useTerminalsStore()
  const drag = useDragStore()
  const overlays = useOverlaysStore()
  const notices = useNoticesStore()
  const navigation = useWorkflowNavigationStore()
  const t = useMessages()

  /** Teilen, Vergrößern, Schließen und Nachbarfeld wählen am aktiven Feld (aus `planGo`). */
  function goInPane(action: PaneAction): void {
    if (action === 'maximize') return mainView.toggleMaximized()
    if (action === 'close') return void terminals.closePane(mainView.activePane)
    if ('focus' in action) return mainView.activateNeighbour(action.focus)
    // Das neue Feld ist leer und aktiv; es zeigt „Session wählen“, „Neue Session“ und „Datei wählen“.
    drag.closePicker()
    void mainView.navigate({ type: 'split', edge: action.split })
  }

  function goTo(command: GoCommand): void {
    const plan = planGo(command, {
      covered: overlays.has('dialog', 'search'),
      hasLayout: !!mainView.layout,
      multiplePanes: mainView.isSplit,
      sessions: context.sessions(),
      currentId: context.currentId(),
      canOpen
    })
    switch (plan.do) {
      case 'nothing':
        return
      case 'backToGrid':
        drag.closePicker()
        return void context.backToGrid()
      case 'features':
        // Auch aus dem Vollbild; die Anordnung bleibt dahinter behalten und fragt nichts.
        drag.closePicker()
        return navigation.showFeatures()
      case 'sidebarTab':
        return void context.showSidebarTab(plan.tab)
      case 'openSession':
        // „Nächste Session, die dich braucht“: öffnen und im Baum aufdecken.
        openSession(plan.session)
        return context.reveal(plan.session.id)
      case 'notice':
        // „Nächste Session, die dich braucht“ und „Rechts teilen“ ohne Anordnung: ein Hinweis.
        return notices.showNotice(t.value.environment.view[plan.notice])
      case 'pane':
        goInPane(plan.action)
    }
  }

  return goHandlers(goTo)
}
