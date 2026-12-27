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
import { ownerOf, pageOptions, pagesOf } from '../../../shared/plugins/registry'

/** Seiten ohne Angaben: Der Name allein ist die Ansicht; dazu die Seiten der Kern-Erweiterungen. */
const simplePages = [
  ...(['archive', 'ended', 'settings', 'imports', 'projectMap'] as const),
  ...pagesOf(corePlugins)
] as const

/**
 * Die Seite einer Nutzer-Erweiterung (erweiterungen/10): `<id>.<seite>`, wie Nutzer-Erweiterungen Namen bekommen.
 * Seiten des Kerns und der Kern-Erweiterungen haben keinen Punkt. Sie zeigt `ExtensionPage.vue`.
 */
type UserPage = `${string}.${string}`
const USER_PAGE = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/

export const isUserPage = (kind: string | undefined): kind is UserPage => kind !== undefined && USER_PAGE.test(kind)

export type SimplePage = (typeof simplePages)[number] | UserPage

/** Alle Hauptseiten einschließlich Board, Workflow-Bibliothek, Arbeitsstand und Kosten. */
export type PageKind = SimplePage | 'features' | 'board' | 'workflows' | 'workContext' | 'review' | 'costs'

/**
 * Der Umfang einer Kostenseite (kosten/06, 07). Ohne `scope` die Übersicht des
 * Ordners (kosten/06); die Seiten für Epic, Feature, Ticket, Session und „Ohne
 * Ticket“ (kosten/07) zeigt `components/costs/CostsPage.vue` je Art.
 */
export type CostScope = { kind: 'epic' | 'feature' | 'ticket' | 'session'; id: string } | { kind: 'without-ticket' }

/** Welche Releases die Ansicht „Releases“ zeigt: die offenen als Bahnen oder die abgeschlossenen als Liste (D24). */
export type ReleaseList = 'open' | 'closed'

/**
 * Wo im Feature Backlog: ohne Angabe die Übersicht der Features, mit `epic` die Seite eines Epics, mit `releases` die
 * Ansicht „Releases“ (releases/04) und dazu mit `release` die Seite eines Releases, benannt nach seiner Datei.
 */
export interface BacklogPlace {
  epic?: string
  releases?: ReleaseList
  release?: string
}

/** Der Ort aus einem Ereignis oder dem Gemerkten: nur, was gesetzt ist; ein Release steht nie ohne `releases`. */
export function backlogPlace(place: { [K in keyof BacklogPlace]?: BacklogPlace[K] | undefined }): BacklogPlace {
  if (place.releases)
    return place.release ? { releases: place.releases, release: place.release } : { releases: place.releases }
  return place.epic ? { epic: place.epic } : {}
}

/** Eine Auswahl gehört zum Verlauf. Ein neuer Entwurf hat erst nach der Anlage eine ID. */
export type WorkflowTarget =
  | { definition?: string; create?: never; run?: never }
  | { create: true; definition?: never; run?: never }
  | { run: string; definition?: never; create?: never }

/** Was Zurück und Vor wissen müssen, um zu prüfen, ob es eine Seite noch gibt. */
export interface PageFacts {
  featureExists(id: string): boolean
  epicExists(id: string): boolean
  /** Die Datei des Releases gibt es noch (releases/04); ohne Angabe gilt sie. */
  releaseExists?(fileName: string): boolean
  /** Den Arbeitsstand gibt es im Projekt dieses Fensters (M15, Ticket 53); ohne Angabe gilt er. */
  workContextExists?(id: string): boolean
  /** Das Ticket (Pfad) gibt es noch, für eine Kostenseite (kosten/07). */
  ticketExists(path: string): boolean
  /** Die Session hat noch Verbrauch im Stoff der Kosten (kosten/07). */
  sessionExists(id: string): boolean
}

/** Die Angaben einer Seite, so weit eine Bedingung sie liest. */
interface PageView {
  kind: string
  feature?: string
  epic?: string
  release?: string
  id?: string
  scope?: CostScope
}

/** Je Umfang einer Kostenseite, ob es ihn noch gibt. */
const COST_SCOPES: Record<Exclude<CostScope['kind'], 'without-ticket'>, (id: string, facts: PageFacts) => boolean> = {
  epic: (id, facts) => facts.epicExists(id),
  feature: (id, facts) => facts.featureExists(id),
  ticket: (id, facts) => facts.ticketExists(id),
  session: (id, facts) => facts.sessionExists(id)
}

/** Je Seite, wann Zurück und Vor sie noch zeigen dürfen; ohne Eintrag immer. */
const resolvers: Partial<Record<PageKind, (view: PageView, facts: PageFacts) => boolean>> = {
  features: (view, facts) =>
    (!view.epic || facts.epicExists(view.epic)) && (!view.release || (facts.releaseExists?.(view.release) ?? true)),
  board: (view, facts) =>
    view.feature !== undefined && facts.featureExists(view.feature) && (!view.epic || facts.epicExists(view.epic)),
  // Ein Stand eines anderen Projekts oder ein gelöschter wird übersprungen (D50).
  workContext: (view, facts) => !view.id || (facts.workContextExists?.(view.id) ?? true),
  // Die Kostenseite eines gelöschten Epics, Features, Tickets oder einer gelöschten Session fällt aus dem Verlauf (kosten/07).
  costs: ({ scope }, facts) =>
    scope && scope.kind !== 'without-ticket' ? COST_SCOPES[scope.kind](scope.id, facts) : true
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
  kind === 'costs' ||
  isSimplePage(kind)

/** Die Seite der Ansicht, oder `undefined` für Raster, Anordnung und Start. */
export function pageOf(view: { kind: string }): PageKind | undefined {
  return isPage(view.kind) ? view.kind : undefined
}

/**
 * Wann die Überschrift einer Seite beim Erscheinen den Fokus bekommt (`MainPages.vue`): bei jeder
 * Seite ohne Angaben und bei jeder Kostenseite, auch beim Wechsel des Umfangs (kosten/07); sonst `undefined`.
 */
export function headingFocusKey(view: PageView): string | undefined {
  if (isSimplePage(view.kind)) return view.kind
  return view.kind === 'costs' ? JSON.stringify(['costs', view.scope ?? null]) : undefined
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

/**
 * Läuft die Kern-Erweiterung, der die Seite `name` gehört (erweiterungen/36)? Der Kern nennt Seiten einer Erweiterung
 * nur beim Namen, nie als Literal-Typ: Fehlt die Erweiterung (Probe „Entfernen“) oder ist sie aus, gibt es die Seite
 * nicht. Seiten des Kerns gehören keiner Erweiterung: `false`.
 */
export function pluginPageRuns(name: string, running: ReadonlySet<string>): boolean {
  const owner = ownerOf(corePlugins, 'pages', name)?.plugin.id
  return owner !== undefined && running.has(owner)
}

/** Will die Seite wissen, ob sie verdeckt ist? `hidden` einer Kern-Erweiterung (Studio, Systemmonitor, Entscheidungen). */
export const pageWantsHidden = (kind: PageKind | undefined): boolean =>
  kind === 'projectMap' || pageOptions(corePlugins, kind)?.hidden === true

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
