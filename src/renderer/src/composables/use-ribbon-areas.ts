import type { RibbonArea } from '../../../shared/ribbon-areas'
import type { AreaSection } from '../frame/go-commands'
import { chooseArea } from '../frame/ribbon'
import { useDrawerStore } from '../stores/drawer'
import { usePluginRegisterStore } from '../stores/plugin-register'
import { useSidebarStore } from '../stores/sidebar'
import { useViewStore } from '../stores/view'
import { useSidebarActions } from './use-sidebar-actions'

/** Was das Wählen eines Bereichs von der Umgebung braucht (`EnvironmentView.vue`). */
interface AreaContext {
  /** Der Ordner der Umgebung: Der Bereich ist je Ordner gemerkt. */
  folder(): string
  /** Zeigt die Seitenleiste oder die Schublade (`use-sidebar-drawer.ts`); `ribbon`: aus dem Ribbon geöffnet. */
  reveal(from?: 'ribbon'): Promise<void>
  /** Der gewählte Bereich im Ribbon: Seitenleiste ein- und ausklappen, schmal die Schublade. */
  toggle(): Promise<void> | void
  /** Der Fokus in den Baum oder die Liste des gewählten Bereichs (`SidePanel.vue`); `sessions`: in den Session-Baum. */
  focusPanel(section?: AreaSection): Promise<void> | undefined
}

/** Was beim Zeigen eines Bereichs mitkommt. */
interface AreaStep {
  /** Seine Übersichtsseite im Hauptbereich, wo es eine gibt. */
  overview: boolean
  /** Der Fokus in seinen Baum. */
  focus: boolean
  /** Im Workspace: der Fokus in den Session-Baum statt in die Liste der Workspaces. */
  section?: AreaSection
  /** Die Seitenleiste ausklappen; ohne Angabe nur, wenn der Fokus hinein soll. */
  reveal?: boolean
}

/**
 * Bereiche wählen (app-rahmen/65): über das Ribbon (`choose`) und „Gehe zu“ (`show`,
 * Plan aus `go-commands.ts`). Gemerkt je Ordner in `sidebarTabs` (Store `sidebar.ts`).
 */
export function useRibbonAreas(context: AreaContext) {
  const sidebar = useSidebarStore()
  const actions = useSidebarActions()
  const mainView = useViewStore()
  const drawer = useDrawerStore()
  const register = usePluginRegisterStore()

  /**
   * Zeigt einen Bereich. Verweigert der Hauptbereich die Navigation (eine Canvas mit
   * Änderungen, Abbruch), bleibt der alte Bereich gewählt und die Seitenleiste, wie sie ist;
   * dann `false`. Gemerkt wird der Bereich erst danach, damit nichts über der alten Seite steht.
   */
  async function show(area: RibbonArea, { overview, focus, section, reveal = focus }: AreaStep): Promise<boolean> {
    const shown =
      overview && area !== 'explorer'
        ? await actions.overview(area)
        : // Ohne Übersicht, die sie ablöst, verlässt der Bereich die Seite Einstellungen (Entscheidung 28).
          await actions.leaveSettings()
    if (!shown) return false
    sidebar.setArea(context.folder(), area)
    if (reveal) await context.reveal()
    if (focus) await context.focusPanel(section)
    return true
  }

  /**
   * Klick im Ribbon: Der gewählte Bereich klappt die Seitenleiste ein und aus (Entscheidung 4,
   * im schmalen Fenster die Schublade, app-rahmen/68), ein anderer zeigt sich mit
   * ausgeklappter Seitenleiste oder offener Schublade und seiner Übersicht darunter. Steht
   * die Seite Einstellungen, verlässt jeder Bereich sie, auch der gewählte (Entscheidung 28).
   * Eine offene Schublade bleibt dabei offen, statt sich mit der Übersicht zu schließen und
   * gleich wieder zu öffnen.
   */
  async function choose(area: RibbonArea): Promise<void> {
    const choice = chooseArea(area, sidebar.areaOf(context.folder()), mainView.page === 'settings', register.userAreas)
    if (choice.do === 'toggle') return context.toggle()
    const shown = await drawer.keepOpen(() => show(choice.area, { overview: choice.overview, focus: false }))
    if (shown) await context.reveal('ribbon')
  }

  return { show, choose }
}
