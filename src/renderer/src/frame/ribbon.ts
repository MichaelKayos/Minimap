/**
 * Was das Ribbon tut (app-rahmen/65, Plan `.scratch/app-rahmen/specs/seitenleiste.md`,
 * Entscheidungen 1, 2 und 4; Clickdummy Variante D, `ACTIONS.area` und
 * `syncPlaceFromPage`). Reine Entscheidungen ohne Vue: welcher Bereich zur Seite im
 * Hauptbereich gehört, ob der gewählte ihr folgt, was ein Klick auf einen Bereich tut
 * und wohin die Pfeiltasten den Fokus bewegen.
 */
import type { Messages } from '../../../shared/i18n'
import {
  isCoreRibbonArea,
  pluginRibbonArea,
  pluginRibbonAreas,
  ribbonAreas,
  type RibbonArea
} from '../../../shared/ribbon-areas'
import { m } from '../composables/use-i18n'
import { isSimplePage, type PageKind } from './pages'

/** Hat der Bereich eine Übersichtsseite im Hauptbereich (Entscheidung 12)? */
export const hasOverview = (area: RibbonArea): boolean =>
  ribbonAreas.some(({ id, overview }) => id === area && overview)

/**
 * Der Name eines Bereichs (oder des Abschnitts Sessions) im Ribbon, in der Kopfzeile und in den Einstellungen: aus
 * dem Katalog des Kerns, bei einem Bereich einer Erweiterung aus ihrem (erweiterungen/18).
 */
export const areaName = (areas: Messages['sidebar']['ribbon']['areas'], area: RibbonArea | 'sessions'): string =>
  area === 'sessions' || isCoreRibbonArea(area) ? areas[area] : (pluginRibbonArea(area)?.title(m()) ?? area)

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

/**
 * Die Seiten, die zu einem Bereich gehören: im Kern die mit gleichem Namen und die Prüfansicht beim Feature Backlog,
 * dazu die Übersichtsseite jedes Bereichs einer Erweiterung (`page` in ihren Daten, erweiterungen/18).
 */
const PAGE_AREAS: Partial<Record<string, RibbonArea>> = {
  workflows: 'workflows',
  workContext: 'workContexts',
  studio: 'studio',
  review: 'features',
  ...Object.fromEntries(pluginRibbonAreas.flatMap(({ id, page }) => (page ? [[page, id as RibbonArea]] : [])))
}

/**
 * Der Bereich, dessen Übersicht der Hauptbereich zeigt: das Raster gehört zum Workspace,
 * dessen Seitenleiste den Session-Baum trägt,
 * Feature Backlog und Board zum Feature Backlog, Workflows (auch ein Lauf) und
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
 * der gewählte Bereich, solange er selbst eine Seite hat; Dateien bleibt stehen. Arbeitsstände
 * bleiben bei Sessions und Raster stehen, wie früher Worktrees: Eine Session aus der Gruppe
 * Worktrees nimmt sie nicht weg (M15, Ticket 74). Andere Seiten wählen ihren Bereich.
 * Gibt den neuen Bereich oder `undefined` (nichts ändern).
 */
export function followedArea(current: RibbonArea, shown: RibbonArea | undefined): RibbonArea | undefined {
  if (!shown || shown === current || !hasOverview(current)) return undefined
  return current === 'workContexts' && shown === 'workspace' ? undefined : shown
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
