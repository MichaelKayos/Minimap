/**
 * Die Kopfzeile je Bereich der Seitenleiste (app-rahmen/66, Plan
 * `.scratch/app-rahmen/specs/seitenleiste.md`, Entscheidungen 12 und 17; Clickdummy
 * Variante D, `headingD`, `showsOverview` und `showsDetail`). Reine Entscheidung ohne Vue:
 * Ist der Name ein Weg zur Übersicht, steht sie gerade im Hauptbereich, und ist ein
 * Eintrag des Bereichs offen, dem der Pfeil zurück gilt?
 */
import type { PluginAreaInfo } from '../../../shared/plugins/registry'
import { pluginRibbonArea, type RibbonArea } from '../../../shared/ribbon-areas'

/** Wem eine Kopfzeile gehört: einem Ribbon-Bereich oder dem Abschnitt Sessions im Workspace. */
export type HeadingArea = RibbonArea | 'sessions'

/** Was der Hauptbereich zeigt, so weit es für die Kopfzeile zählt (Store `view.ts`). */
export interface HeadingView {
  /** Die Art der Ansicht (`view.kind`). */
  kind: string
  /** Das geöffnete Epic im Feature Backlog. */
  epic?: string | undefined
  /** Die Ansicht „Releases“ des Feature Backlogs, auch die Seite eines Releases (releases/04). */
  releases?: boolean | undefined
  /** Ein Lauf, ein gewählter oder ein neuer Workflow auf der Seite Workflows. */
  run?: string | undefined
  definition?: string | undefined
  create?: boolean | undefined
  /** Der Arbeitsstand im Editor (M15, Ticket 53). */
  id?: string | undefined
  /** Ein Feld zeigt eine Session, oder eine neue startet. */
  sessionOpen: boolean
  /** Die Seite einer Erweiterung zeigt einen Eintrag statt ihrer Übersicht (`overviewLink` ihrer Liste, whiteboards/08). */
  itemOpen?: boolean | undefined
}

/** Der Name als Knopf: `current` heißt, die Übersicht steht; `back`, ein Eintrag ist offen. */
interface HeadingLink {
  current: boolean
  back: boolean
}

const workflowItem = (view: HeadingView): boolean => !!(view.run || view.definition || view.create)

/**
 * Je Bereich mit Übersicht, wann sie steht und wann ein Eintrag offen ist; Sessions ist der
 * Abschnitt im Workspace mit dem Raster „Alle Sessions“. Workspace (die
 * Felder sind schon die Seite), Dateien fehlt: Sein Name bleibt Text. Ein Bereich einer
 * Erweiterung (Inbox, Studio) folgt seiner Seite (`headingLink`).
 */
const RULES: Partial<Record<HeadingArea, (view: HeadingView) => HeadingLink>> = {
  sessions: (view) => ({ current: view.kind === 'grid', back: view.sessionOpen }),
  features: (view) => ({
    current: view.kind === 'features' && !view.epic && !view.releases,
    back:
      view.kind === 'board' || view.kind === 'review' || (view.kind === 'features' && !!(view.epic || view.releases))
  }),
  workflows: (view) => {
    const here = view.kind === 'workflows'
    return { current: here && !workflowItem(view), back: here && workflowItem(view) }
  },
  projectMap: (view) => ({ current: view.kind === 'projectMap', back: false }),
  workContexts: (view) => {
    const here = view.kind === 'workContext'
    return { current: here && !view.id, back: here && !!view.id }
  }
}

/**
 * Der Name als Weg zur Übersicht, oder `undefined`: Er bleibt Text. Ein Bereich einer Erweiterung mit Übersicht
 * wie die Inbox: aktuell, solange ihre Seite steht (erweiterungen/18); zeigt sie einen Eintrag, führt der Name zurück.
 */
export function headingLink(
  area: HeadingArea,
  view: HeadingView,
  users: readonly PluginAreaInfo[] = []
): HeadingLink | undefined {
  const page = pluginRibbonArea(area, users)?.page
  if (!page) return RULES[area]?.(view)
  const here = view.kind === page
  return { current: here && !view.itemOpen, back: here && !!view.itemOpen }
}

/** Was der Name als Knopf bindet: der Pfeil zurück nennt „Zurück zu …“, die stehende Übersicht `aria-current`. */
export function headingLinkAttrs(link: HeadingLink, backLabel: string) {
  return {
    class: { back: link.back },
    'aria-current': link.current ? ('page' as const) : undefined,
    'aria-label': link.back ? backLabel : undefined,
    title: link.back ? backLabel : undefined
  }
}

/** Eine Aktion rechts in der Kopfzeile, so weit sie ein Menü oder den Umschalter der Workspaces öffnet. */
interface HeadingPopup {
  popup?: 'menu' | 'dialog' | undefined
  switcher?: true | undefined
}

/** Wie offen die Popups der Kopfzeile sind: der Umschalter der Workspaces und das Menü am Plus (Studio). */
export interface HeadingPopups {
  switcherOpen: boolean
  switcherId: string
  menu: { open: boolean; id: string } | undefined
}

/**
 * Was ein Knopf rechts über sein Popup sagt: Das Plus des Umschalters hängt den Umschalter an
 * (`data-workspace-side`), ein Menü-Plus meldet sein Menü nur, solange es offen ist.
 */
export function headingActionAttrs(action: HeadingPopup, popups: HeadingPopups) {
  const menu = action.popup === 'menu' ? popups.menu : undefined
  if (action.switcher)
    return {
      'data-workspace-side': true,
      'aria-haspopup': action.popup,
      'aria-expanded': popups.switcherOpen,
      'aria-controls': popups.switcherId
    }
  return {
    'data-workspace-side': undefined,
    'aria-haspopup': action.popup,
    'aria-expanded': menu?.open,
    'aria-controls': menu?.open ? menu.id : undefined
  }
}
