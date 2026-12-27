/**
 * Was ein Tab zeigt (user-interface/02): eine `View` als einzige Quelle.
 * Reine Logik ohne Vue: `next` liefert zu einer Ansicht und einem Ereignis die
 * nächste. Welcher Tab ein Ereignis bekommt, entscheidet `main-view.ts`; der
 * Verlauf (`view-history.ts`) merkt sich Ansichten und setzt sie bei Zurück und Vor wieder.
 *
 * Eine offene Ansicht ist eine Anordnung von Feldern (`layout.ts`, app-rahmen/46):
 * beliebig viele, neben- und untereinander (app-rahmen/38). Genau eins ist aktiv.
 */
import type { PaneId } from '../../../shared/pane'
import * as layouts from './layout'
import type { Content, Edge, Layout, Pane } from './layout'
import { freeSlot, paneShowing } from './pane-showing'
import { backlogPlace, type CostScope, type ReleaseList, type WorkflowTarget } from './pages'
import type { PlaceEvent } from './place-events'
import type { View } from './view-history'
import type { SessionId } from '../../../shared/brands'

type OpenView = Extract<View, { kind: 'open' }>
type Via = NonNullable<OpenView['via']>

/** Was im Hauptbereich geschieht. */
export type ViewEvent =
  /** `content` allein: eine Anordnung mit einem Feld, das das aktive ersetzt (im losen Tab, `main-view.ts`). */
  | { type: 'show'; content: Content }
  /**
   * Was geöffnet wird (terminal/35): Steht es schon in einem Feld, wird dieses
   * aktiv; ein leeres aktives Feld zeigt es; sonst bekommt es ein neues Feld an
   * der Seite `edge` des aktiven, das aktiv wird. Ohne Workspace-Tab vorn im losen Tab (`main-view.ts`).
   */
  | { type: 'open'; content: Content; edge: Edge }
  /** Aus dem Vollbild: zurück zum Board darunter, sonst ins Raster. */
  | { type: 'leave' }
  /** Die neue Session ohne ID im Vollbild. */
  | { type: 'starting' }
  /**
   * Teilt das Feld `pane` (ohne: das aktive) an der Seite `edge`: Dort entsteht
   * ein neues Feld mit `content` (ohne: leer), das die Tastatur bekommt.
   */
  | { type: 'split'; edge: Edge; pane?: PaneId | undefined; content?: Content | undefined }
  /**
   * Der äußere Rand des Hauptbereichs: `content` (ohne: leer, für einen Start,
   * terminal/56) als Spalte oder Zeile über die ganze Höhe oder Breite.
   */
  | { type: 'splitRoot'; edge: Edge; content?: Content | undefined }
  /**
   * Das Feld `pane` zieht an die Seite `edge` des Feldes `target` oder, mit
   * `'root'`, an den äußeren Rand (app-rahmen/40): derselbe Inhalt, dieselbe ID.
   */
  | { type: 'move'; pane: PaneId; target: PaneId | 'root'; edge: Edge }
  /** Das Feld zeigt etwas anderes. */
  | { type: 'replace'; pane: PaneId; content: Content }
  | { type: 'empty-pane'; pane: PaneId }
  /** Ein Klick in ein Feld macht es aktiv. */
  | { type: 'activate'; pane: PaneId }
  /** ✕ eines Feldes: Sein Platz geht an den Nachbarn. Das letzte Feld schließt so nicht (`close-pane` leert es). */
  | { type: 'close'; pane: PaneId }
  /** Die Session hat eine neue ID (`/clear`): Ihr Feld folgt ihr. */
  | { type: 'follow'; from: SessionId; to: SessionId }
  /** Die Anordnung `layout` im vorderen Tab, so wie sie ist; ein Board darunter bleibt darunter. */
  | { type: 'arrange'; layout: Layout }
  /** Raster, Seite, Worktree, Arbeitsstand: `place-events.ts`. */
  | PlaceEvent
  | { type: 'review'; path: string }
  /** Eine Kostenseite (kosten/06, 07); ohne `scope` die Übersicht. */
  | { type: 'costs'; scope?: CostScope | undefined }
  | ({ type: 'workflows' } & WorkflowTarget)
  /**
   * Features oder Board: unter einem Vollbild bleiben sie darunter liegen.
   * `epic`: in der Übersicht die Seite des Epics, im Board der Rückweg dorthin (workflow-board/49).
   * `releases` und `release`: die Ansicht „Releases“ und die Seite eines Releases (`BacklogPlace`, releases/04).
   */
  | {
      type: 'features'
      epic?: string | undefined
      releases?: ReleaseList | undefined
      release?: string | undefined
    }
  | { type: 'board'; feature: string; epic?: string | undefined }
  /** Features und Board gehen; ein Vollbild bleibt, ohne etwas darunter. */
  | { type: 'closeBoard' }

/** Nur diese Ansichten können den Rückweg zum Board tragen. */
function canReturnToBoard(view: View): view is Extract<View, { kind: 'open' | 'starting' }> {
  return view.kind === 'open' || view.kind === 'starting'
}

/** Das Board unter der Ansicht, auf das „◀“ zurückführt. */
export function viaOf(view: View): Via | undefined {
  if (canReturnToBoard(view)) return view.via
  if (view.kind === 'features' || view.kind === 'board') return view
  return undefined
}

const withEpic = <T extends object>(view: T, epic: string | undefined): T & { epic?: string } =>
  epic ? { ...view, epic } : view

const withVia = <T extends object>(view: T, via: Via | undefined): T & { via?: Via } => (via ? { ...view, via } : view)

/** Die Ansicht des Boards selbst, ohne Vollbild darüber. */
export const viewOfVia = (via: Via | undefined): View => via ?? { kind: 'grid' }

/** Features oder Board: als Ansicht, oder unter einem Vollbild. */
function workflow(view: View, via: Via | undefined): View {
  if (canReturnToBoard(view)) {
    const { via: _old, ...rest } = view
    return withVia(rest, via)
  }
  if (via) return viewOfVia(via)
  return view.kind === 'board' || view.kind === 'features' ? { kind: 'grid' } : view
}

/** Die Anordnung, falls die Ansicht eine hat. */
export function layoutOf(view: View): Layout | undefined {
  return view.kind === 'open' ? view.layout : undefined
}

/** Das aktive Feld, das die Tastatur bekommt. */
export function activePaneOf(view: View): Pane | undefined {
  const layout = layoutOf(view)
  return layout && layouts.paneById(layout, layout.active)
}

/** Die Anordnung ändert sich; ist sie danach dieselbe, bleibt die Ansicht dieselbe. */
export function inLayout(view: View, change: (layout: Layout) => Layout): View {
  if (view.kind !== 'open') return view
  const layout = change(view.layout)
  return layout === view.layout ? view : { ...view, layout }
}

/**
 * Das Feld, in dem `content` schon steht: dieselbe Datei, dieselbe Shell oder
 * dieselbe Session, als Terminal oder Leseansicht. Jede Session, Shell und Datei
 * steht in höchstens einem Feld (app-rahmen/39, terminal/42). Ohne Inhalt (ein
 * leeres neues Feld) keines.
 */
function paneWith(layout: Layout, content: Content | undefined): Pane | undefined {
  return content && paneShowing(layout, content)
}

/** Das Feld der offenen Ansicht, in dem `content` schon steht. */
function paneIn(view: View, content: Content): Pane | undefined {
  const layout = layoutOf(view)
  return layout && paneWith(layout, content)
}

/** Das Feld mit `content` wird aktiv; zeigt es die Session anders (Terminal statt Leseansicht), wechselt es. */
function activateExisting(layout: Layout, pane: Pane, content: Content): Layout {
  return layouts.activate(layouts.replace(layout, pane.id, content), pane.id)
}

/** Das aktive Feld zeigt `content`; ohne Anordnung entsteht eine mit dem Feld `id`. */
function show(view: View, content: Content, keepSplit: boolean, id: PaneId): View {
  const active = activePaneOf(view)
  // Steht der Inhalt schon in einem Feld, wird dieses aktiv, statt das aktive zu ersetzen.
  const existing = keepSplit ? paneIn(view, content) : undefined
  if (existing) return inLayout(view, (layout) => activateExisting(layout, existing, content))
  if (active && keepSplit && view.kind === 'open')
    return { ...view, layout: layouts.replace(view.layout, active.id, content) }
  return withVia({ kind: 'open', layout: layouts.single(active?.id ?? id, content, active?.locked) }, viaOf(view))
}

/**
 * Öffnen, ohne zu ersetzen (terminal/35): Nur wenn das aktive Feld etwas zeigt,
 * entsteht ein neues daneben. Eine Vorlage oder Ansicht (`durable`) füllt zuerst
 * einen ihrer freien Plätze; sind alle belegt, wächst sie wie jede Anordnung.
 */
function open(view: View, content: Content, edge: Edge, id: PaneId): View {
  const active = activePaneOf(view)
  const slot = view.kind === 'open' && view.layout.durable && !paneIn(view, content) && freeSlot(view.layout)
  if (slot) return inLayout(view, (layout) => layouts.activate(layouts.replace(layout, slot.id, content), slot.id))
  if (view.kind !== 'open' || !active?.content || paneIn(view, content)) return show(view, content, true, id)
  return { ...view, layout: layouts.split(view.layout, active.id, edge, id, content) }
}

/** Ereignisse, die nur die Anordnung des Vollbilds ändern; ohne Vollbild bleibt die Ansicht. */
type LayoutEvent = Extract<
  ViewEvent,
  { type: 'split' | 'splitRoot' | 'move' | 'replace' | 'empty-pane' | 'activate' | 'close' | 'follow' }
>

const LAYOUT_EVENTS: ReadonlySet<ViewEvent['type']> = new Set<LayoutEvent['type']>([
  'split',
  'splitRoot',
  'move',
  'replace',
  'empty-pane',
  'activate',
  'close',
  'follow'
])

const isLayoutEvent = (event: ViewEvent): event is LayoutEvent => LAYOUT_EVENTS.has(event.type)

function changeLayout(layout: Layout, event: LayoutEvent, id: PaneId): Layout {
  switch (event.type) {
    case 'split': {
      // Kein zweites Feld mit demselben Inhalt: Das bestehende wird aktiv (Ziehen auf eine Randzone verschiebt es: `move`, `stores/drag.ts`).
      const existing = paneWith(layout, event.content)
      return existing
        ? layouts.activate(layout, existing.id)
        : layouts.split(layout, event.pane ?? layout.active, event.edge, id, event.content)
    }
    case 'splitRoot': {
      const existing = paneWith(layout, event.content)
      return existing
        ? layouts.activate(layout, existing.id)
        : layouts.insertRoot(layout, event.edge, id, event.content)
    }
    case 'move':
      return layouts.move(layout, event.pane, event.target, event.edge)
    case 'replace':
      return layouts.replace(layout, event.pane, event.content)
    case 'empty-pane':
      return layouts.replace(layout, event.pane, undefined)
    case 'activate':
      return layouts.activate(layout, event.pane)
    case 'close':
      // ✕ eines Feldes: nur, wenn es mehr als eins gibt.
      return layouts.close(layout, event.pane) ?? layout
    case 'follow':
      return layouts.followSession(layout, event.from, event.to)
  }
}

/** Ereignisse, deren Ansicht nicht von der bisherigen abhängt: eine Seite statt des Rasters oder das Raster selbst. */
type PageEvent = Extract<
  ViewEvent,
  { type: 'grid' | 'page' | 'review' | 'costs' | 'workflows' | 'worktree' | 'workContext' }
>

const PAGE_VIEWS: { [K in PageEvent['type']]: (event: Extract<PageEvent, { type: K }>) => View } = {
  grid: () => ({ kind: 'grid' }),
  page: (event) => ({ kind: event.kind }),
  review: (event) => ({ kind: 'review', path: event.path }),
  costs: (event) => (event.scope ? { kind: 'costs', scope: event.scope } : { kind: 'costs' }),
  workflows: ({ type, ...target }) => ({ kind: type, ...target }),
  worktree: (event) => ({ kind: 'worktree', path: event.path }),
  // Ein Arbeitsstand im Editor; ohne `id` die Übersicht (M15, Ticket 53).
  workContext: (event) => (event.id ? { kind: 'workContext', id: event.id } : { kind: 'workContext' })
}

const isPageEvent = (event: ViewEvent): event is PageEvent => Object.hasOwn(PAGE_VIEWS, event.type)

export const pageView = (event: PageEvent): View => (PAGE_VIEWS[event.type] as (event: PageEvent) => View)(event)

/**
 * Die nächste Ansicht. Ein Ereignis, das nicht passt, etwa „teilen“ ohne
 * Vollbild, lässt die Ansicht, wie sie ist (dasselbe Objekt). `id`: die ID,
 * die ein neues Feld bekommt, falls das Ereignis eins anlegt.
 */
export function next(view: View, event: ViewEvent, id: PaneId): View {
  if (isLayoutEvent(event)) return inLayout(view, (layout) => changeLayout(layout, event, id))
  if (isPageEvent(event)) return pageView(event)
  switch (event.type) {
    case 'show':
      return show(view, event.content, false, id)
    case 'open':
      return open(view, event.content, event.edge, id)
    case 'leave':
      return canReturnToBoard(view) ? viewOfVia(view.via) : view
    case 'starting':
      return withVia({ kind: 'starting' }, viaOf(view))
    case 'arrange':
      return withVia({ kind: 'open', layout: event.layout }, viaOf(view))
    case 'features':
      return workflow(view, { kind: 'features', ...backlogPlace(event) })
    case 'board':
      return workflow(view, withEpic({ kind: 'board' as const, feature: event.feature }, event.epic))
    case 'closeBoard':
      return workflow(view, undefined)
  }
}
