/**
 * Was der Hauptbereich zeigt (user-interface/02): eine `View` als einzige Quelle.
 * Reine Logik ohne Vue: `next` liefert zu einer Ansicht und einem Ereignis die
 * nächste. Der Store `stores/view.ts` hält sie; der Verlauf (`view-history.ts`)
 * merkt sich Ansichten und setzt sie bei Zurück und Vor wieder.
 *
 * Eine offene Ansicht ist eine Anordnung von Feldern (`layout.ts`, app-rahmen/46):
 * beliebig viele, neben- und untereinander (app-rahmen/38). Genau eins ist aktiv.
 */
import { paneIdOf, type PaneId } from '../../../shared/pane'
import * as layouts from './layout'
import type { Content, Edge, Layout, Pane } from './layout'
import { freeSlot, paneShowing } from './pane-showing'
import type { SimplePage, WorkflowTarget } from './pages'
import type { View } from './view-history'
import type { SessionId } from '../../../shared/brands'

type OpenView = Extract<View, { kind: 'open' }>
type Via = NonNullable<OpenView['via']>

/** Was im Hauptbereich geschieht. */
export type ViewEvent =
  /** Das Vollbild zeigt `content`: eine Anordnung mit einem Feld, das das aktive ersetzt. */
  | { type: 'show'; content: Content }
  /**
   * Was geöffnet wird (terminal/35): Steht es schon in einem Feld, wird dieses
   * aktiv; ein leeres aktives Feld zeigt es; sonst bekommt es ein neues Feld an
   * der Seite `edge` des aktiven, das aktiv wird. Ohne Anordnung das Vollbild.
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
  /**
   * Die behaltene Anordnung kommt zurück (app-rahmen/43), so wie sie war; ein
   * Board darunter bleibt darunter.
   */
  | { type: 'arrange'; layout: Layout }
  | { type: 'grid' }
  /** Die Ansicht eines Worktrees; `null` der Hauptordner (worktree-management/09). */
  | { type: 'worktree'; path: string | null }
  /** Eine Seite ohne Angaben statt des Rasters (`pages.ts`). */
  | { type: 'page'; kind: SimplePage }
  | { type: 'review'; path: string }
  | ({ type: 'workflows' } & WorkflowTarget)
  /**
   * Features oder Board: unter einem Vollbild bleiben sie darunter liegen.
   * `epic`: in der Übersicht die Seite des Epics, im Board der Rückweg dorthin (workflow-board/49).
   */
  | { type: 'features'; epic?: string | undefined }
  | { type: 'board'; feature: string; epic?: string | undefined }
  /** Features und Board gehen; ein Vollbild bleibt, ohne etwas darunter. */
  | { type: 'closeBoard' }

/** Nur diese Ansichten können den Rückweg zum Board tragen. */
function canReturnToBoard(view: View): view is Extract<View, { kind: 'open' | 'detail' | 'starting' }> {
  return view.kind === 'open' || view.kind === 'detail' || view.kind === 'starting'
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
const viewOfVia = (via: Via | undefined): View => via ?? { kind: 'grid' }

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
  return view.kind === 'open' || view.kind === 'detail' ? view.layout : undefined
}

/** Das aktive Feld, das die Tastatur bekommt. */
export function activePaneOf(view: View): Pane | undefined {
  const layout = layoutOf(view)
  return layout && layouts.paneById(layout, layout.active)
}

/** Die Anordnung ändert sich; ist sie danach dieselbe, bleibt die Ansicht dieselbe. */
function inLayout(view: View, change: (layout: Layout) => Layout): View {
  if (view.kind !== 'open' && view.kind !== 'detail') return view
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

/**
 * Die nächste Ansicht. Ein Ereignis, das nicht passt, etwa „teilen“ ohne
 * Vollbild, lässt die Ansicht, wie sie ist (dasselbe Objekt). `id`: die ID,
 * die ein neues Feld bekommt, falls das Ereignis eins anlegt.
 */
export function next(view: View, event: ViewEvent, id: PaneId): View {
  if (isLayoutEvent(event)) {
    if (view.kind === 'detail' && event.type === 'close')
      return view.layout.active === event.pane ? viewOfVia(view.via) : view
    return inLayout(view, (layout) => changeLayout(layout, event, id))
  }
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
    case 'grid':
      return { kind: 'grid' }
    case 'page':
      return { kind: event.kind }
    case 'review':
      return { kind: 'review', path: event.path }
    case 'workflows': {
      const { type, ...target } = event
      return { kind: type, ...target }
    }
    case 'worktree':
      return { kind: 'worktree', path: event.path }
    case 'features':
      return workflow(view, withEpic({ kind: 'features' as const }, event.epic))
    case 'board':
      return workflow(view, withEpic({ kind: 'board' as const, feature: event.feature }, event.epic))
    case 'closeBoard':
      return workflow(view, undefined)
  }
}

/**
 * Der ganze Stand des Hauptbereichs, den `navigate` (`stores/view.ts`) ändert:
 * die Ansicht, die behaltene Anordnung hinter Raster, Liste oder Board
 * (app-rahmen/43), das vergrößerte Feld (app-rahmen/42) und wie viele Feld-IDs
 * schon vergeben sind. Nur `view` gehört zum Verlauf.
 */
export interface Frame {
  view: View
  parked?: Layout | undefined
  maximized?: PaneId | undefined
  paneCount: number
}

/** Ein Schritt im Hauptbereich: ein Ereignis des Reducers oder einer, der die behaltene Anordnung betrifft. */
export type Step =
  | ViewEvent
  | { type: 'lock-pane'; pane: PaneId; locked: boolean }
  /** Schließen auf Wunsch des Nutzers, auch beim erneuten Prüfen nach einer Rückfrage. */
  | { type: 'close-pane'; pane: PaneId }
  | { type: 'move-to-sidebar'; pane: PaneId }
  | { type: 'detail'; content: Content }
  /** Über dem Workspace, mit dem ganzen Platz; Schließen holt die Anordnung zurück (`openOverlay`). */
  | { type: 'overlay'; content: Content }
  | { type: 'workspace' }
  /** Zurück zum Raster: Die Anordnung bleibt behalten; ohne Anordnung geht das Vollbild (`leave`). */
  | { type: 'park' }
  /** „Workspace öffnen“: Die behaltene Anordnung kommt unverändert zurück. */
  | { type: 'unpark' }
  /**
   * Zurück und Vor (app-rahmen/44): Was in der Anordnung aus dem Verlauf schon
   * in einem Feld steht, bleibt dort (`adoptIds`); ist dieselbe Teilung da,
   * behält sie ihre Anteile. Zu Raster, Liste oder Board bleibt die gezeigte
   * Anordnung behalten.
   */
  | { type: 'restore'; view: View }
  /** Die Anordnung ändert sich ohne neues Feld, etwa am Teiler. Kein Weg im Verlauf. */
  | { type: 'reshape'; change: (layout: Layout) => Layout }

/** Ein Schritt von außen: alles außer dem Teiler, der nicht navigiert. */
export type NavigationStep = Exclude<Step, { type: 'reshape' }>

/** Die Anordnung des Fensters, gezeigt oder behalten. */
export const arrangementOf = (frame: Frame): Layout | undefined =>
  frame.view.kind === 'open' ? frame.view.layout : frame.parked

/** Die gezeigten und behaltenen Felder für die Wächter und den Abbau. */
export function retainedLayoutOf(frame: Frame): Layout | undefined {
  const workspace = arrangementOf(frame)
  if (frame.view.kind !== 'detail') return workspace
  const detail = activePaneOf(frame.view)!
  if (!workspace) return frame.view.layout
  const retained = layouts.paneById(workspace, detail.id)
    ? layouts.replace(workspace, detail.id, detail.content)
    : layouts.insertRoot(workspace, 'right', detail.id, detail.content)
  return layouts.setPaneLocked(retained, detail.id, !!detail.locked)
}

function openDetail(frame: Frame, content: Content, via: Via | undefined, under?: View): Frame {
  const workspace = arrangementOf(frame)
  const current = frame.view.kind === 'detail' ? paneIn(frame.view, content) : undefined
  const pane = (workspace && paneWith(workspace, content)) ?? current
  const id = pane?.id ?? paneIdOf(frame.paneCount + 1)
  const detail = { kind: 'detail' as const, layout: layouts.single(id, content, pane?.locked) }
  const view = withVia(under ? { ...detail, under } : detail, via)
  return settle(
    { ...frame, parked: workspace, maximized: undefined, paneCount: pane ? frame.paneCount : frame.paneCount + 1 },
    view
  )
}

/** Die Ansicht unter einem Overlay; ohne Overlay keine. */
const underOf = (view: View): View | undefined => (view.kind === 'detail' ? view.under : undefined)

/**
 * Overlay (git-integration): `content` bekommt den ganzen Hauptbereich, und
 * Schließen führt zur Ansicht davor zurück (`under`), etwa zum Workspace mit
 * seiner Anordnung oder zur Session im Detail. Ein weiteres Overlay ersetzt das
 * gezeigte und behält die Ansicht darunter. Steht `content` im Workspace darunter
 * schon in einem Feld, wird dieses aktiv.
 */
function openOverlay(frame: Frame, content: Content): Frame {
  const under = underOf(frame.view) ?? frame.view
  const shown = under.kind === 'open' ? paneWith(arrangementOf(frame) ?? under.layout, content) : undefined
  if (shown) return apply(unpark(frame), { type: 'activate', pane: shown.id })
  return openDetail(frame, content, viaOf(frame.view), under)
}

/** Das Overlay geht: Ein Workspace darunter kommt mit seiner jetzigen Anordnung zurück, sonst die Ansicht davor. */
function closeOverlay(frame: Frame, under: View): Frame {
  if (under.kind === 'open' && frame.parked) return apply(frame, { type: 'arrange', layout: frame.parked })
  return restore(frame, under)
}

/** Die Ansicht steht; zeigt sie eine Anordnung, ist es die einzige, und nur das aktive Feld bleibt vergrößert. */
function settle(frame: Frame, view: View): Frame {
  const layout = layoutOf(view)
  const maximized = layout && layout.active === frame.maximized ? frame.maximized : undefined
  return { ...frame, view, parked: view.kind === 'open' ? undefined : frame.parked, maximized }
}

/** Die behaltene Anordnung folgt einer Session auf ihre neue ID; ebenso Ersetzen und Schließen (terminal/35). */
function parkedAfter(parked: Layout | undefined, event: ViewEvent): Layout | undefined {
  if (!parked) return parked
  if (event.type === 'follow') return layouts.followSession(parked, event.from, event.to)
  if (event.type === 'replace') return layouts.replace(parked, event.pane, event.content)
  if (event.type === 'empty-pane') return layouts.replace(parked, event.pane, undefined)
  if (event.type === 'close') return layouts.close(parked, event.pane) ?? parked
  return parked
}

/** Ereignisse, nach denen ein vergrößertes Feld vergrößert bleiben darf; alle anderen stellen die Anordnung wieder her. */
const keepsMaximized = new Set<ViewEvent['type']>(['show', 'open', 'replace', 'follow', 'activate'])

/** Explizites Teilen macht die Detailansicht zum Workspace. */
function arrangeFromDetail(frame: Frame, detail: Extract<View, { kind: 'detail' }>, edge: Edge): Frame {
  const pane = activePaneOf(detail)!
  const workspace = frame.parked
  const layout =
    workspace && pane.content
      ? layoutOf(open({ kind: 'open', layout: workspace }, pane.content, edge, pane.id))!
      : detail.layout
  const arranged = layouts.setPaneLocked(layout, pane.id, !!pane.locked)
  return settle(frame, withVia({ kind: 'open', layout: arranged }, detail.via))
}

/**
 * Teilen aus der Detailansicht: Sie wird zum Workspace (`arrangeFromDetail`).
 * Ihr Inhalt kann dabei in ein leeres Feld der behaltenen Anordnung ziehen und
 * dessen ID tragen; das Teilen gilt dann diesem Feld statt der alten ID.
 */
function splitFromDetail(
  frame: Frame,
  detail: Extract<View, { kind: 'detail' }>,
  event: Extract<ViewEvent, { type: 'split' | 'splitRoot' }>
): { frame: Frame; event: ViewEvent } {
  const arranged = arrangeFromDetail(frame, detail, event.edge)
  if (event.type !== 'split' || event.pane !== detail.layout.active) return { frame: arranged, event }
  const layout = layoutOf(arranged.view)
  const moved = layout && paneWith(layout, activePaneOf(detail)?.content)
  return { frame: arranged, event: moved ? { ...event, pane: moved.id } : event }
}

/** Ein Ereignis des Reducers; die behaltene Anordnung folgt, wo es sie betrifft. */
function apply(frame: Frame, given: ViewEvent): Frame {
  let event = given
  const detail = frame.view.kind === 'detail' ? frame.view : undefined
  const closesDetail = detail && event.type === 'close' && detail.layout.active === event.pane
  // Ein Overlay geht: Die Anordnung darunter kommt zurück, wie sie war.
  if (closesDetail && detail.under) return closeOverlay(frame, detail.under)
  const parked = closesDetail ? frame.parked : parkedAfter(frame.parked, event)
  let current: Frame = { ...frame, parked }
  if (detail && (event.type === 'split' || event.type === 'splitRoot'))
    ({ frame: current, event } = splitFromDetail(current, detail, event))
  // Was ein Feld zeigen soll, kommt in die behaltene Anordnung, statt eine neue anzufangen.
  if (event.type === 'show' || event.type === 'open') current = advance(current, { type: 'unpark' })
  if (!keepsMaximized.has(event.type)) current = { ...current, maximized: undefined }
  const after = next(current.view, event, paneIdOf(current.paneCount + 1))
  if (after !== current.view) return settle({ ...current, paneCount: current.paneCount + 1 }, after)
  // Nichts hat sich geändert: derselbe Stand.
  const same = current.view === frame.view && current.parked === frame.parked && current.maximized === frame.maximized
  return same ? frame : current
}

/** Zurück und Vor setzen die Ansicht aus dem Verlauf. Das Vergrößern endet. */
function restore(frame: Frame, target: View): Frame {
  const plain = { ...frame, maximized: undefined }
  if (target.kind === 'detail') {
    const content = activePaneOf(target)?.content
    return content ? openDetail(plain, content, target.via, target.under) : frame
  }
  if (target.kind !== 'open') return settle({ ...plain, parked: arrangementOf(frame) }, target)
  const before = target.restoreShares ? retainedLayoutOf(frame) : arrangementOf(frame)
  let count = frame.paneCount
  const adopted = layouts.adoptIds(target.layout, before, () => paneIdOf(++count))
  const layout = before && !target.restoreShares ? layouts.withSharesOf(adopted, before) : adopted
  const { restoreShares: _history, ...view } = target
  return settle({ ...plain, paneCount: count }, { ...view, layout })
}

/** Der Workspace übernimmt Zielanteile und Laufzeit-IDs, auch wenn gerade ein Detail sichtbar ist. */
export function workspaceFrame(frame: Frame, target: Layout | undefined): Frame {
  let count = frame.paneCount
  const fresh = (): PaneId => paneIdOf(++count)
  const layout = target ? layouts.adoptIds(target, retainedLayoutOf(frame), fresh) : layouts.single(fresh())
  return settle(
    { ...frame, paneCount: count, maximized: undefined },
    withVia({ kind: 'open', layout }, viaOf(frame.view))
  )
}

/**
 * Was das ✕ des Feldes tut: In einer Teilung schließt es. Das letzte Feld des
 * Vollbilds bleibt als leeres Feld stehen; ein leeres schließt nicht. In der
 * Detailansicht führt eine Shell zurück, alles andere schließt das Detail.
 */
function closeEventOf(view: View, single: boolean, pane: Pane): ViewEvent | undefined {
  if (!single) return { type: 'close', pane: pane.id }
  if (view.kind === 'open') return pane.content ? { type: 'empty-pane', pane: pane.id } : undefined
  return pane.content?.kind === 'shell' ? { type: 'leave' } : { type: 'close', pane: pane.id }
}

function closePane(frame: Frame, id: PaneId): Frame {
  const layout = layoutOf(frame.view)
  const pane = layout && layouts.paneById(layout, id)
  if (!pane || pane.locked) return frame
  const event = closeEventOf(frame.view, layout.root.kind === 'pane', pane)
  return event ? apply(frame, event) : frame
}

function unpark(frame: Frame): Frame {
  return frame.parked && frame.view.kind !== 'open' ? apply(frame, { type: 'arrange', layout: frame.parked }) : frame
}

function openWorkspace(frame: Frame): Frame {
  if (frame.view.kind === 'open') return frame
  if (frame.parked) return unpark(frame)
  return apply(frame, { type: 'arrange', layout: layouts.single(paneIdOf(frame.paneCount + 1)) })
}

function park(frame: Frame): Frame {
  const now = frame.view
  if (now.kind !== 'open') return apply(frame, { type: 'leave' })
  const view = next(now, { type: 'leave' }, paneIdOf(frame.paneCount + 1))
  return { ...frame, view, parked: now.layout, maximized: undefined }
}

function reshape(frame: Frame, change: (layout: Layout) => Layout): Frame {
  const layout = layoutOf(frame.view)
  const after = layout && change(layout)
  return after && after !== layout && frame.view.kind === 'open'
    ? { ...frame, view: { ...frame.view, layout: after } }
    : frame
}

/** Gibt den Platz frei, auch wenn das Feld gerade hinter einer anderen Ansicht wartet. */
function movePaneToSidebar(frame: Frame, pane: PaneId): Frame {
  const layout = retainedLayoutOf(frame)
  const moving = layout && layouts.paneById(layout, pane)
  if (!moving || moving.locked) return frame
  const parked = frame.parked && layouts.close(frame.parked, pane)
  if (frame.view.kind === 'detail' && frame.view.layout.active === pane)
    return apply({ ...frame, parked }, { type: 'close', pane })
  if (frame.view.kind !== 'open') return { ...frame, parked }
  return apply(frame, frame.view.layout.root.kind === 'pane' ? { type: 'leave' } : { type: 'close', pane })
}

/**
 * Der nächste Stand nach einem Schritt. Reine Funktion: `navigate` rechnet
 * erst alle Schritte durch, fragt dann die Wächter und setzt den Stand einmal.
 */
export function advance(frame: Frame, step: Step): Frame {
  if (step.type === 'move-to-sidebar') return movePaneToSidebar(frame, step.pane)
  if (step.type === 'close-pane') return closePane(frame, step.pane)
  if (step.type === 'lock-pane') {
    const change = (layout: Layout): Layout => layouts.setPaneLocked(layout, step.pane, step.locked)
    return { ...frame, view: inLayout(frame.view, change), parked: frame.parked && change(frame.parked) }
  }
  if (step.type === 'detail') return openDetail(frame, step.content, viaOf(frame.view))
  if (step.type === 'overlay') return openOverlay(frame, step.content)
  if (step.type === 'workspace') return openWorkspace(frame)
  if (step.type === 'park') return park(frame)
  if (step.type === 'unpark') return unpark(frame)
  if (step.type === 'restore') return restore(frame, step.view)
  if (step.type === 'reshape') return reshape(frame, step.change)
  return apply(frame, step)
}

/** Die Felder von `before`, die gehen: Ihr Inhalt steht danach in keinem Feld mehr. */
export function leavingOf(before: Layout | undefined, after: Layout | undefined): PaneId[] {
  if (!before) return []
  return after ? layouts.leavingPanes(before, after) : layouts.panes(before).map(({ id }) => id)
}

/** Was die Anordnung verlassen hat: Inhalte von `before`, die in `after` nicht mehr stehen. */
export function leftContents(before: Layout | undefined, after: Layout | undefined): Content[] {
  const kept = after ? layouts.panes(after).flatMap(({ content }) => content ?? []) : []
  return (before ? layouts.panes(before) : []).flatMap(({ content }) =>
    content && !kept.some((one) => layouts.sameContent(one, content)) ? [content] : []
  )
}

/** Die Session im Terminal eines Feldes, nicht in der Leseansicht. */
export function terminalOf(content: Content | undefined): SessionId | undefined {
  return content?.kind === 'session' && !content.reading ? content.id : undefined
}

/** Die Session in der Leseansicht eines Feldes. */
export function readingOf(content: Content | undefined): SessionId | undefined {
  return content?.kind === 'session' && content.reading ? content.id : undefined
}

/** Die Shell eines Feldes (terminal/42). */
export function shellOf(content: Content | undefined): string | undefined {
  return content?.kind === 'shell' ? content.shell : undefined
}

/** Die Worktree-Kopie eines Tickets in einem Feld (worktree-management/23). */
export function ticketCopyOf(content: Content | undefined): Extract<Content, { kind: 'ticketCopy' }> | undefined {
  return content?.kind === 'ticketCopy' ? content : undefined
}

/** Die Datei eines Worktrees neben dem Ordner in einem Feld, nur zum Lesen (worktree-management/16). */
export function worktreeFileOf(content: Content | undefined): Extract<Content, { kind: 'worktreeFile' }> | undefined {
  return content?.kind === 'worktreeFile' ? content : undefined
}

/** Der Diff einer Datei aus der Git-Leiste in einem Feld (git/06). */
export function gitDiffOf(content: Content | undefined): Extract<Content, { kind: 'gitDiff' }> | undefined {
  return content?.kind === 'gitDiff' ? content : undefined
}

/** Der Diff einer Datei aus der Ansicht eines Worktrees in einem Feld (worktree-management/30). */
export function worktreeDiffOf(content: Content | undefined): Extract<Content, { kind: 'worktreeDiff' }> | undefined {
  return content?.kind === 'worktreeDiff' ? content : undefined
}

/**
 * Der Worktree der Übersicht (`null` der Hauptordner), auch wenn ein Overlay über ihr
 * liegt: So bleibt sie dahinter stehen, mit Listen, Filter und Fokus (worktree-management/30).
 */
export function overviewWorktreeOf(view: View): { path: string | null } | undefined {
  const shown = underOf(view) ?? view
  return shown.kind === 'worktree' ? { path: shown.path } : undefined
}

/**
 * Der Worktree, in dem man gerade ist (`null` der Hauptordner): seine Ansicht oder der Diff
 * einer ihrer Dateien darüber. Dort starten „Neue Session“ und „Neues Terminal“, und der
 * Reiter markiert ihn; über jedem anderen Overlay und im Feld der Anordnung keiner.
 */
export function worktreeHereOf(view: View): { path: string | null } | undefined {
  const here = view.kind === 'worktree' || !!worktreeDiffOf(activePaneOf(view)?.content)
  return here ? overviewWorktreeOf(view) : undefined
}

/** Die Tabelle der Remote-Branches auf `origin` in einem Feld (git-integration/11, I18). */
export function gitRemoteBranchesOf(content: Content | undefined): boolean {
  return content?.kind === 'gitRemoteBranches'
}

/** Die Datei eines Feldes. */
export function fileOf(content: Content | undefined): string | undefined {
  return content?.kind === 'file' ? content.path : undefined
}
