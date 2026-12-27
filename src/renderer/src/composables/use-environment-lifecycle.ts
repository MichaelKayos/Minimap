import { watch } from 'vue'
import { usePersonalTargetStore } from '../stores/personal-target'
import { useProjectStart } from './use-project-start'
import { useDragStore } from '../stores/drag'
import { useNativeQuickStartStore } from '../stores/native-quick-start'
import { useNewSessionStore } from '../stores/new-session'
import { useShellsStore } from '../stores/shells'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkspaceSwitcherStore } from '../stores/workspace-switcher'
import { useEnvironmentScope } from './use-environment-scope'
import { useNewTerminalKey } from './use-new-terminal-key'
import { useQuickStartHere } from './use-quick-start-here'
import { useSessionSearchKey } from './use-session-search-key'
import { useViewHistory } from './use-view-history'
import { useWorkspaceSwitcherKey } from './use-workspace-switcher'

/**
 * Was mit einer Umgebung in `EnvironmentView` beginnt und endet (infrastructure/27): die
 * Tasten am Fenster, das Ende von Epic, Umschalter und Ziehen mit der Umgebung, die Shells vom
 * Neuladen und der Weg von „Neue Session“. In dieser Reihenfolge, wie zuvor in der Komponente.
 */
export function useEnvironmentLifecycle(path: () => string) {
  const personal = usePersonalTargetStore()
  watch(
    [path, () => personal.enabled],
    () => {
      if (personal.enabled) void personal.refresh()
    },
    { immediate: true }
  )
  const shells = useShellsStore()
  const navigation = useWorkflowNavigationStore()
  const workspaceSwitcher = useWorkspaceSwitcherStore()
  const drag = useDragStore()

  // Zurück und Vor in der Titelzeile (app-rahmen/30).
  useViewHistory()
  useWorkspaceSwitcherKey()
  useNewTerminalKey(() => shells.openHere())
  useSessionSearchKey()

  // Epic, Umschalter und ein hängendes Ziehen enden mit der Umgebung.
  useEnvironmentScope(path, {
    withoutEpic: () => navigation.withoutEpic(),
    closeSwitcher: () => workspaceSwitcher.close(),
    dragEnded: () => drag.fileDragEnded()
  })

  const startup = useProjectStart(async () => !!(await shells.restore()))
  // Menü und Kürzel „Neue Session“ starten wie die Karte: in der gezeigten Ansicht, im Raster nach dem Schalter.
  useNewSessionStore().onQuickStart(useQuickStartHere())
  // Bei nativem Standard ohne Dialog in den rechten Seitenbereich (M15, Ticket 58, D47).
  const nativeQuickStart = useNativeQuickStartStore()
  useNewSessionStore().onNativeQuickStart(() => nativeQuickStart.start())
  return startup
}
