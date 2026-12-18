/**
 * Was das Ribbon tut (app-rahmen/65, Plan `.scratch/app-rahmen/specs/seitenleiste.md`,
 * Entscheidungen 1, 2 und 4; Clickdummy Variante D, `ACTIONS.area` und
 * `syncPlaceFromPage`). Reine Entscheidungen ohne Vue: welcher Bereich zur Seite im
 * Hauptbereich gehört, ob der gewählte ihr folgt, was ein Klick auf einen Bereich tut
 * und wohin die Pfeiltasten den Fokus bewegen.
 */
import { ribbonAreas, type RibbonArea } from '../../../shared/ribbon-areas'
import { isSimplePage, type PageKind } from './pages'

/** Hat der Bereich eine Übersichtsseite im Hauptbereich (Entscheidung 12)? */
export const hasOverview = (area: RibbonArea): boolean =>
  ribbonAreas.some(({ id, overview }) => id === area && overview)

/** Was der Hauptbereich zeigt, so weit es für den Bereich zählt (Store `view.ts`). */
export interface ShownPage {
  /** Die Art der Ansicht (`view.kind`). */
  kind: string
  page: PageKind | undefined
  /** Das Feature Backlog oder Board, aus dem die Ansicht kommt (`workflowView`). */
  workflowView: string | undefined
  /** Eine Anordnung oder die neue Session beim Start füllt den Hauptbereich. */
  fullscreen: boolean
}

/** Die Seiten, die zu einem Bereich mit gleichem Namen gehören. */
const PAGE_AREAS: Partial<Record<PageKind, RibbonArea>> = {
  inbox: 'inbox',
  workflows: 'workflows',
  studio: 'studio',
  review: 'features'
}

/**
 * Der Bereich, dessen Übersicht der Hauptbereich zeigt: das Raster gehört zum Workspace,
 * dessen Seitenleiste den Session-Baum trägt,
 * Feature Backlog und Board zum Feature Backlog, Inbox, Workflows (auch ein Lauf) und
 * Studio zu sich. Eine Session oder Datei in Feldern, ein Worktree, Archiv, Beendete und
 * Einstellungen gehören zu keinem: Dann bleibt der gewählte Bereich, wie er ist. Den
 * Workspace wählt nur das Ribbon oder „Gehe zu“, denn auch eine Session aus dem Baum kann
 * in der Anordnung aufgehen.
 */
export function areaOfPage(shown: ShownPage): RibbonArea | undefined {
  const own = shown.page && PAGE_AREAS[shown.page]
  if (own) return own
  if (shown.fullscreen || isSimplePage(shown.page) || shown.kind === 'worktree') return undefined
  return shown.workflowView ? 'features' : 'workspace'
}

/**
 * Öffnet der Hauptbereich die Seite eines anderen Bereichs (Gehe zu, Suche, Zurück), folgt
 * der gewählte Bereich, solange er selbst eine Seite hat; Dateien und Worktrees bleiben stehen.
 * Gibt den neuen Bereich oder `undefined` (nichts ändern).
 */
export function followedArea(current: RibbonArea, shown: RibbonArea | undefined): RibbonArea | undefined {
  return shown && shown !== current && hasOverview(current) ? shown : undefined
}

/** Was ein Klick auf einen Bereich im Ribbon tut. */
type RibbonChoice =
  /** Der gewählte Bereich: Seitenleiste ein- oder ausklappen (Entscheidung 4). */
  | { do: 'toggle' }
  /** Ein anderer: wählen, Seitenleiste ausklappen und, wo es eine gibt, seine Übersicht zeigen. */
  | { do: 'show'; area: RibbonArea; overview: boolean }

/**
 * Steht die Seite Einstellungen (`onSettings`), zeigt sich jeder Bereich, auch der gewählte,
 * ohne die Seitenleiste einzuklappen (Entscheidung 28); `use-ribbon-areas.ts` verlässt die Seite.
 */
export function chooseArea(area: RibbonArea, current: RibbonArea, onSettings = false): RibbonChoice {
  return area === current && !onSettings ? { do: 'toggle' } : { do: 'show', area, overview: hasOverview(area) }
}
