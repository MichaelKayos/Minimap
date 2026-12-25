/**
 * Die Aktionen rechts in der Kopfzeile je Bereich der Seitenleiste (app-rahmen/66, Plan
 * `.scratch/app-rahmen/specs/seitenleiste.md`; Clickdummy Variante D, `AREA_ACTIONS`). Reine
 * Entscheidung ohne Vue: welche Knöpfe in welcher Reihenfolge, mit Name, Popup und Sperre.
 * Was ein Knopf tut, setzt `SidebarHeading.vue` ein (Ereignisse und Aktionen der Seitenleiste).
 */
import { m } from '../composables/use-i18n'
import { pluginRibbonArea, type PluginRibbonArea } from '../../../shared/ribbon-areas'
import type { HeadingArea } from './sidebar-heading'

/** Eine Aktion rechts in der Kopfzeile, als `icon-button square`. */
export interface HeadingAction {
  key: 'plus' | 'collapse' | 'search'
  icon: 'plus' | 'collapseAll' | 'search'
  label: string
  title?: string
  run(opener: HTMLElement): void
  /** Öffnet ein Menü oder den Umschalter der Workspaces. */
  popup?: 'menu' | 'dialog'
  /** Der Umschalter der Workspaces hängt sich an dieses Plus (`use-workspace-switcher.ts`). */
  switcher?: true
  /** Gerade nicht möglich, etwa „Neuer Workspace …“ ohne Anordnung. */
  disabled?: boolean
  /** Ein Schalter wie die Lupe: gedrückt, solange die Suche offen ist. */
  pressed?: boolean
}

/** Die Suche in der Liste eines Bereichs einer Erweiterung (whiteboards/08): ob sie offen ist, und der Wechsel. */
export interface ListSearch {
  open: boolean
  toggle(): void
}

/** „Filtern“ in Sessions: Knopf mit eigenem Menü (`SessionFilterMenu.vue`, app-rahmen/72). */
type HeadingSlot = HeadingAction | { key: 'filter' }

/** Was die Knöpfe tun und was sie über den Zustand wissen; die Kopfzeile setzt es ein. */
export interface HeadingActionServices {
  collapse(): void
  addWorkspace(): void
  newSessionDialog(): void
  newFeature(): void
  newWorkflow(): void
  /** Legt einen Arbeitsstand an; die Liste trägt das Feld für den Namen (M15, Ticket 53). */
  addWorkContext(): void
  /** Das „+“ eines Bereichs einer Erweiterung öffnet das Menü ihrer Liste (erweiterungen/30). */
  addInArea(opener: HTMLElement): void
  /** Die Suche in der Liste eines Bereichs einer Erweiterung; bis sie geladen ist, keine. */
  listSearch: ListSearch | undefined
  /** Ob „Neuer Workspace …“ gerade geht: mit Anordnung, geladener und ruhender Bibliothek. */
  canAddWorkspace: boolean
  /** Der Titel von „Neue Session …“ mit dem Kürzel dieses Systems. */
  newSessionTitle: string
  /** In der Prüfansicht legt das Plus kein neues Feature an. */
  reviewing: boolean
}

const filter: HeadingSlot = { key: 'filter' }

const collapse = (run: () => void): HeadingAction => ({
  key: 'collapse',
  icon: 'collapseAll',
  label: m().sidebar.collapseAll,
  run
})
const plus = (label: string, run: HeadingAction['run'], more: Partial<HeadingAction> = {}): HeadingAction => ({
  key: 'plus',
  icon: 'plus',
  label,
  run,
  ...more
})

const searchToggle = (label: string, search: ListSearch | undefined): HeadingAction => ({
  key: 'search',
  icon: 'search',
  label,
  run: () => search?.toggle(),
  pressed: search?.open ?? false
})

/**
 * Die Aktionen je Bereich, in dieser Reihenfolge; in Sessions Filtern zwischen Plus und Alle
 * zuklappen. Das Plus im Workspace speichert die aktuelle Anordnung unter neuem Namen als
 * Workspace; die Liste trägt den Dialog.
 */
type ActionsOf = (services: HeadingActionServices) => HeadingSlot[]
const AREA_ACTIONS: Record<Exclude<HeadingArea, PluginRibbonArea> | 'settings', ActionsOf> = {
  workspace: (s) => [
    plus(m().workspace.add, () => s.addWorkspace(), {
      title: m().workspace.addTitle,
      popup: 'dialog',
      disabled: !s.canAddWorkspace
    })
  ],
  sessions: (s) => [
    plus(m().sidebar.nav.newSessionWithOptions, () => s.newSessionDialog(), { title: s.newSessionTitle }),
    filter,
    collapse(() => s.collapse())
  ],
  features: (s) => (s.reviewing ? [] : [plus(m().sidebar.nav.newFeature, () => s.newFeature())]),
  workflows: (s) => [plus(m().workflows.newWorkflow, () => s.newWorkflow())],
  explorer: (s) => [collapse(() => s.collapse())],
  // Das Plus legt einen Arbeitsstand an; die Liste trägt das Feld für den Namen (M15, Ticket 53).
  workContexts: (s) => [plus(m().workContexts.create, () => s.addWorkContext())],
  projectMap: () => [],
  settings: () => []
}

/**
 * Ein Bereich einer Erweiterung hat ein „+“, wenn seine Daten `add` nennen (erweiterungen/30): Es öffnet das Menü
 * seiner Liste (das Studio: „Prototyp hinzufügen“) oder ihren Dialog. Davor steht mit `search` die Lupe
 * (whiteboards/08), ein Schalter: gedrückt, solange die Suche offen ist. Sonst keine Aktionen (erweiterungen/18).
 */
function pluginActions(area: string, services: HeadingActionServices): HeadingSlot[] {
  const { add, search } = pluginRibbonArea(area) ?? {}
  return [
    ...(search ? [searchToggle(search.title(m()), services.listSearch)] : []),
    ...(add ? [plus(add.title(m()), (opener) => services.addInArea(opener), { popup: add.popup ?? 'menu' })] : [])
  ]
}

/** Die Knöpfe rechts in der Kopfzeile eines Bereichs; über den Einstellungen keine. */
export function headingActions(area: HeadingArea | 'settings', services: HeadingActionServices): HeadingSlot[] {
  const core = (AREA_ACTIONS as Partial<Record<string, ActionsOf>>)[area]
  return core ? core(services) : pluginActions(area, services)
}
