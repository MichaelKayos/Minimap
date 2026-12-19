/**
 * Die Seiten des Hauptbereichs (user-interface/10): was statt des Rasters steht und
 * keine Anordnung von Feldern ist. Reine Logik ohne Vue; welche Komponente eine
 * Seite zeigt, steht in `components/frame/MainPages.vue`.
 *
 * Eine neue Seite ohne Angaben (wie das Archiv) braucht einen Namen in
 * `simplePages`, ihre Komponente in `MainPages.vue` und einen Auslöser, der
 * `{ type: 'page', kind }` an `navigate` gibt (Rezept
 * `docs/howto/ansicht-im-hauptbereich.md`). Die Seite einer Kern-Erweiterung steht
 * in ihren Daten (`pages` in `definePlugin`, erweiterungen/03).
 */
import { corePlugins } from '../../../shared/plugins'
import { pageOptions, pagesOf } from '../../../shared/plugins/registry'

/** Seiten ohne Angaben: Der Name allein ist die Ansicht; dazu die Seiten der Kern-Erweiterungen. */
const simplePages = [...(['archive', 'ended', 'studio', 'settings'] as const), ...pagesOf(corePlugins)] as const

/**
 * Die Seite einer Nutzer-Erweiterung (erweiterungen/10): `<id>.<seite>`, wie Nutzer-Erweiterungen Namen bekommen.
 * Seiten des Kerns und der Kern-Erweiterungen haben keinen Punkt. Sie zeigt `ExtensionPage.vue`.
 */
type UserPage = `${string}.${string}`
const USER_PAGE = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/

export const isUserPage = (kind: string | undefined): kind is UserPage => kind !== undefined && USER_PAGE.test(kind)

export type SimplePage = (typeof simplePages)[number] | UserPage

/** Alle Hauptseiten einschließlich Board und Workflow-Bibliothek. */
export type PageKind = SimplePage | 'features' | 'board' | 'workflows' | 'workContext' | 'review'

/** Eine Auswahl gehört zum Verlauf. Ein neuer Entwurf hat erst nach der Anlage eine ID. */
export type WorkflowTarget =
  | { definition?: string; create?: never; run?: never }
  | { create: true; definition?: never; run?: never }
  | { run: string; definition?: never; create?: never }

/** Was Zurück und Vor wissen müssen, um zu prüfen, ob es eine Seite noch gibt. */
export interface PageFacts {
  featureExists(id: string): boolean
  epicExists(id: string): boolean
  /** Den Arbeitsstand gibt es im Projekt dieses Fensters (M15, Ticket 53); ohne Angabe gilt er. */
  workContextExists?(id: string): boolean
}

/** Die Angaben einer Seite, so weit eine Bedingung sie liest. */
interface PageView {
  kind: string
  feature?: string
  epic?: string
  id?: string
}

/** Je Seite, wann Zurück und Vor sie noch zeigen dürfen; ohne Eintrag immer. */
const resolvers: Partial<Record<PageKind, (view: PageView, facts: PageFacts) => boolean>> = {
  features: (view, facts) => !view.epic || facts.epicExists(view.epic),
  board: (view, facts) =>
    view.feature !== undefined && facts.featureExists(view.feature) && (!view.epic || facts.epicExists(view.epic)),
  // Ein Stand eines anderen Projekts oder ein gelöschter wird übersprungen (D50).
  workContext: (view, facts) => !view.id || (facts.workContextExists?.(view.id) ?? true)
}

/** Eine Seite ohne Angaben, etwa das Archiv. */
export const isSimplePage = (kind: string | undefined): kind is SimplePage =>
  (simplePages as readonly (string | undefined)[]).includes(kind) || isUserPage(kind)

const isPage = (kind: string): kind is PageKind =>
  kind === 'features' ||
  kind === 'board' ||
  kind === 'workflows' ||
  kind === 'workContext' ||
  kind === 'review' ||
  isSimplePage(kind)

/** Die Seite der Ansicht, oder `undefined` für Raster, Anordnung und Start. */
export function pageOf(view: { kind: string }): PageKind | undefined {
  return isPage(view.kind) ? view.kind : undefined
}

/** Ob die Seite noch zu zeigen ist: Das Feature gibt es, das Epic auch. Was keine Seite ist, gilt. */
export function pageResolves(view: PageView, facts: PageFacts): boolean {
  const kind = pageOf(view)
  return !kind || (resolvers[kind]?.(view, facts) ?? true)
}

/**
 * Seiten mit eigenem Filter (Board, Feature Backlog, `filter` einer Kern-Erweiterung wie der Inbox): Dort fokussiert Strg+F den Filter
 * der Seite statt die Suche mit „Sessions“ zu öffnen (suche/07, Q13).
 */
export const hasPageFilter = (kind: PageKind | undefined): boolean =>
  kind === 'board' || kind === 'features' || pageOptions(corePlugins, kind)?.filter === true

/** Will die Seite wissen, ob sie verdeckt ist? Studio (die native View), `hidden` einer Kern-Erweiterung (Systemmonitor). */
export const pageWantsHidden = (kind: PageKind | undefined): boolean =>
  kind === 'studio' || pageOptions(corePlugins, kind)?.hidden === true

/**
 * Nimmt der Filter der Seite Strg+F (suche/07, Q13)? Nur, wenn die Seite ihr Feld
 * gerade zeigt und der Fokus nicht in der Seitenleiste liegt; sonst öffnet die
 * Taste die Suche mit „Sessions“ (Klickdummy).
 */
export function pageFilterTakesKey({
  page,
  filterShown,
  inSidebar
}: {
  page: PageKind | undefined
  filterShown: boolean
  inSidebar: boolean
}): boolean {
  return !inSidebar && filterShown && hasPageFilter(page)
}
