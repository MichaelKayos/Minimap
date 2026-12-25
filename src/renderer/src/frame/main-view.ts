/**
 * Der Stand des Hauptbereichs eines Fensters (user-interface/02, app-rahmen/92): seine Tabs und wohin ein Schritt
 * geht. Reine Logik ohne Vue: `advance` liefert zu einem Stand und einem Schritt den nächsten; was ein Tab daraus
 * macht, rechnen `tab-view.ts` und `view-reducer.ts`. Der Store `stores/view.ts` hält den Stand.
 *
 * Wohin ein Schritt geht (Plan `.scratch/app-rahmen/specs/tabs.md`, Entscheidungen 3, 5, 15, 20, 22, 23):
 * - Seiten und was allein gezeigt wird (Ribbon, Seitenleiste, Gehe zu, Suche, Kachel, Explorer, Git-Leiste) kommen
 *   in den losen Tab und ersetzen seinen Inhalt; ohne ihn entsteht er rechts neben dem vorderen. Workspace-Tabs und
 *   feste Tabs ersetzt nichts.
 * - Steht das Ziel schon in einem Tab, kommt dieser nach vorn, und sein Feld wird aktiv (ein Zuhause über alle
 *   Tabs, app-rahmen/94). Was in einem anderen Tab steht, kommt in kein zweites Feld: Ersetzen damit ändert nichts, und
 *   eine Anordnung, die von woanders kommt (Vorlage, Verlauf), lässt dieses Feld leer. Ein gespeicherter Workspace als
 *   Tab öffnet dagegen, wie er gespeichert ist: Sein Inhalt zieht aus dem anderen Tab um, dessen Feld wird leer.
 * - Öffnen neben dem aktiven Feld bleibt im Workspace-Tab, wenn einer vorn steht; sonst kommt es in den losen Tab
 *   (Entscheidung 22). Teilen im losen Tab macht ihn zum Workspace-Tab (`settleTabs`).
 * - Ein fester Tab bleibt (Entscheidung 23): „◀“ und Board schließen zeigen ihr Ziel im losen Tab.
 * - Zurück und Vor wirken nur im vorderen Tab, mit seinem eigenen Verlauf (Entscheidung 8, app-rahmen/96).
 * - Was ein Feld betrifft, geht an den Tab mit diesem Feld; eine Session mit neuer ID folgt in allen Tabs.
 */
import { paneIdOf, type PaneId } from '../../../shared/pane'
import { displacedFrom } from './displaced'
import * as layouts from './layout'
import type { Content, Layout } from './layout'
import {
  bringToFront,
  closeTab,
  frontTab,
  frontView,
  keepTab,
  linkWorkspace,
  looseTab,
  openLoose,
  openTab,
  retainedTab,
  settleTabs,
  tabById,
  tabOfWorkspace,
  tabWith,
  withDisplaced,
  withHomesMovedTo,
  withoutHomesElsewhere,
  withTabView,
  type Tab,
  type Tabs
} from './tabs'
import {
  apply,
  closePane,
  dropPane,
  lockPane,
  movePaneToSidebar,
  reshape,
  restoreIn,
  settle,
  type TabFrame
} from './tab-view'
import { paneShowing } from './pane-showing'
import { movePaneToTab } from './tab-move'
import { viewKey, type Overlay, type View } from './view-history'
import { activePaneOf, layoutOf, next, pageView, viaOf, viewOfVia, type ViewEvent } from './view-reducer'
import type { SessionId } from '../../../shared/brands'

/**
 * Der ganze Stand des Hauptbereichs, den `navigate` (`stores/view.ts`) ändert: die Tabs (`tabs.ts`), das
 * vergrößerte Feld des vorderen Tabs (app-rahmen/42) und wie viele Feld-IDs das Fenster schon vergeben hat. Nur die
 * Ansicht des vorderen Tabs gehört zum Verlauf.
 */
export interface Frame {
  tabs: Tabs
  maximized?: PaneId | undefined
  paneCount: number
}

/** Was ein Mod+Klick, ein Mittelklick oder „In neuem Tab öffnen“ öffnet: etwas für ein Feld oder eine Seite. */
export type TabTarget = { content: Content } | { view: View }

/** Ein Schritt im Hauptbereich: ein Ereignis des Reducers, einer für ein Feld oder einer für die Tabs. */
export type Step =
  | ViewEvent
  | { type: 'lock-pane'; pane: PaneId; locked: boolean }
  /** Schließen auf Wunsch des Nutzers, auch beim erneuten Prüfen nach einer Rückfrage. */
  | { type: 'close-pane'; pane: PaneId }
  /** Was das Feld zeigte, gibt es nicht mehr (Session beendet, Shell weg, Datei gelöscht): wie ✕, ohne Sperre. */
  | { type: 'drop-pane'; pane: PaneId }
  | { type: 'move-to-sidebar'; pane: PaneId }
  /** Im losen Tab, mit dem ganzen Platz; Schließen führt dorthin zurück, wo es geöffnet wurde (`openOverlay`). */
  | { type: 'overlay'; content: Content }
  /** Der Bereich Workspace: der zuletzt benutzte Workspace-Tab, ohne ihn ein neuer mit einem leeren Feld. */
  | { type: 'workspace' }
  /**
   * Ein Workspace-Tab (app-rahmen/93): Ist der gespeicherte Workspace `workspaceId` schon offen, kommt sein Tab nach
   * vorn; sonst entsteht rechts neben dem vorderen ein neuer mit `layout` (neue Feld-IDs) oder einem leeren Feld,
   * ohne `workspaceId` unbenannt („+“). Was `layout` hält und in einem anderen Tab steht, zieht in den neuen um; das
   * Feld dort bleibt leer stehen (app-rahmen/94). Sonst ändert sich kein anderer Tab.
   */
  | { type: 'workspace-tab'; workspaceId?: string; layout?: Layout }
  /** Ein fester Tab mit dem Ziel; steht es schon in einem Tab, kommt dieser nach vorn. */
  | ({ type: 'open-tab' } & TabTarget)
  | { type: 'keep-tab'; tab: number }
  | { type: 'front-tab'; tab: number }
  /** Schließt einen Tab; was dabei sein Feld verlässt, fragt vorher (`view-transitions.ts`). */
  | { type: 'close-tab'; tab: number }
  /**
   * Das Feld zieht in den Workspace-Tab `tab` um, ohne `tab` in einen neuen (app-rahmen/100, `tab-move.ts`): Es geht
   * wie beim Schließen, kommt dort rechts neben das aktive Feld, und das Ziel kommt nach vorn. Nichts fragt.
   */
  | { type: 'move-to-tab'; pane: PaneId; tab?: number }
  /**
   * Zurück und Vor (app-rahmen/44, 96): Die Ansicht aus dem Verlauf des vorderen Tabs kommt in diesen Tab; was in
   * einem anderen Tab steht, bleibt dort, sein Feld leer. Was schon in einem Feld steht, bleibt dort (`adoptIds`).
   */
  | { type: 'restore'; view: View }
  /** Die Anordnung ändert sich ohne neues Feld, etwa am Teiler. Kein Weg im Verlauf. */
  | { type: 'reshape'; change: (layout: Layout) => Layout }

/** Ein Schritt von außen: alles außer dem Teiler, der nicht navigiert. */
export type NavigationStep = Exclude<Step, { type: 'reshape' }>

const grid: View = { kind: 'grid' }

/** Die Ansicht des vorderen Tabs: was der Hauptbereich zeigt. */
export const viewOf = (frame: Frame): View => frontTab(frame.tabs)?.view ?? grid

const isWorkspace = (tab: Tab | undefined): boolean => tab?.kind === 'workspace'

/** Die Anordnung des Workspace: im vorderen Workspace-Tab, sonst im zuletzt benutzten dahinter. */
export function arrangementOf(frame: Frame): Layout | undefined {
  const front = frontTab(frame.tabs)
  const workspace = isWorkspace(front) ? front : retainedTab(frame.tabs)
  return workspace && layoutOf(workspace.view)
}

/**
 * Die montierten Anordnungen für Wächter und Abbau (Entscheidung 20): die des vorderen Tabs und die des zuletzt
 * benutzten Workspace-Tabs dahinter. Höchstens zwei.
 */
export function mountedLayoutsOf(frame: Frame): Layout[] {
  const shown = [frontTab(frame.tabs), retainedTab(frame.tabs)]
  return shown.flatMap((tab) => (tab && layoutOf(tab.view) ? [layoutOf(tab.view)!] : []))
}

/**
 * Was das Fenster noch hält, montiert oder nicht: die Anordnungen aller Tabs und, was ein Overlay verdeckt (es kommt
 * mit Esc zurück). Was hier fehlt, hat das Fenster verlassen (`left`).
 */
export function heldLayoutsOf(frame: Frame): Layout[] {
  return frame.tabs.list.flatMap(({ view }) => {
    const under = view.kind === 'open' ? view.overlay?.under : undefined
    return [layoutOf(view), under && layoutOf(under)].flatMap((layout) => layout ?? [])
  })
}

/** Der Tab rechnet einen Schritt; das Vergrößern gilt nur im vorderen. */
function inTab(frame: Frame, id: number, change: (tab: TabFrame, workspace: boolean) => TabFrame): Frame {
  const tab = tabById(frame.tabs, id)
  if (!tab) return frame
  const front = frontTab(frame.tabs)?.id === id
  const before: TabFrame = {
    view: tab.view,
    paneCount: frame.paneCount,
    maximized: front ? frame.maximized : undefined
  }
  const after = change(before, isWorkspace(tab))
  if (after === before) return frame
  const tabs = withTabView(frame.tabs, id, after.view)
  return { tabs, paneCount: after.paneCount, maximized: front ? after.maximized : frame.maximized }
}

const inFront = (frame: Frame, change: (tab: TabFrame, workspace: boolean) => TabFrame): Frame => {
  const front = frontTab(frame.tabs)
  return front ? inTab(frame, front.id, change) : frame
}

/** Ein anderer Tab kommt nach vorn: Das Vergrößern endet. */
function toFront(frame: Frame, id: number): Frame {
  const tabs = bringToFront(frame.tabs, id)
  return tabs === frame.tabs ? frame : { ...frame, tabs, maximized: undefined }
}

/** Der lose Tab kommt nach vorn, ohne ihn entsteht er mit dem Raster; dann rechnet er den Schritt. */
function inLoose(frame: Frame, change: (tab: TabFrame) => TabFrame): Frame {
  const loose = looseTab(frame.tabs)
  const front = loose ? toFront(frame, loose.id) : { ...frame, tabs: openLoose(frame.tabs, grid), maximized: undefined }
  return inFront(front, change)
}

/** Der Tab, dessen Anordnung das Feld `pane` hat. */
const tabOfPane = (tabs: Tabs, pane: PaneId): Tab | undefined =>
  tabs.list.find(({ view }) => {
    const layout = layoutOf(view)
    return !!layout && !!layouts.paneById(layout, pane)
  })

/** Eine Seite (Entscheidung 15): ihr Tab kommt nach vorn; sonst zeigt sie der lose Tab. */
function toPage(frame: Frame, view: View): Frame {
  const home = tabWith(frame.tabs, viewKey(view))
  if (home) return toFront(frame, home.id)
  return inLoose(frame, (tab) => settle(tab, view))
}

/** Steht `content` nur unter dem Overlay des Tabs, zeigt er wieder, was darunter steht. */
function uncovered(tab: TabFrame, content: Content): TabFrame {
  const view = tab.view
  const under = view.kind === 'open' ? view.overlay?.under : undefined
  const shown = layoutOf(view)
  const hidden = !shown || !paneShowing(shown, content)
  return under && hidden ? settle(tab, under) : tab
}

/** Was allein gezeigt oder geöffnet wird; `alone`: ein Feld im losen Tab statt eines neuen im Workspace-Tab. */
function openContent(frame: Frame, event: Extract<ViewEvent, { type: 'show' | 'open' }>): Frame {
  const home = tabWith(frame.tabs, event.content)
  // Steht es schon in einem Tab, wird sein Feld aktiv (`open` ersetzt nichts, was schon steht); unter einem Overlay
  // kommt es hervor, das Overlay geht.
  if (home)
    return inTab(toFront(frame, home.id), home.id, (tab) =>
      apply(uncovered(tab, event.content), { ...event, type: 'open', edge: 'right' })
    )
  const front = frontTab(frame.tabs)
  if (event.type === 'open' && isWorkspace(front)) return inFront(frame, (tab) => apply(tab, event))
  return inLoose(frame, (tab) => apply(tab, { type: 'show', content: event.content }))
}

/**
 * „◀“: im losen Tab zurück ins Board darunter oder ins Raster; ein Workspace-Tab oder fester Tab bleibt stehen, und
 * das Ziel kommt in den losen Tab (Entscheidung 23).
 */
function leave(frame: Frame): Frame {
  const front = frontTab(frame.tabs)
  if (!front || front.kind === 'loose') return inFront(frame, (tab) => apply(tab, { type: 'leave' }))
  return toPage(frame, viewOfVia(viaOf(front.view)))
}

function openWorkspace(frame: Frame): Frame {
  const front = frontTab(frame.tabs)
  if (isWorkspace(front)) return frame
  const workspace = tabById(frame.tabs, frame.tabs.workspace)
  if (workspace) return toFront(frame, workspace.id)
  const pane = layouts.single(paneIdOf(frame.paneCount + 1))
  return { tabs: openTab(frame.tabs, 'workspace', { kind: 'open', layout: pane }), paneCount: frame.paneCount + 1 }
}

function openWorkspaceTab(frame: Frame, step: Extract<Step, { type: 'workspace-tab' }>): Frame {
  const open = step.workspaceId === undefined ? undefined : tabOfWorkspace(frame.tabs, step.workspaceId)
  if (open) return toFront(frame, open.id)
  let count = frame.paneCount
  const fresh = (): PaneId => paneIdOf(++count)
  // Er öffnet, wie er gespeichert ist: Was davon schon in einem anderen Tab steht, zieht um, sein Feld dort wird leer.
  const layout = step.layout ? layouts.adoptIds(step.layout, undefined, fresh) : layouts.single(fresh())
  const others = step.layout ? withHomesMovedTo(frame.tabs, step.layout) : frame.tabs
  return { tabs: openTab(others, 'workspace', { kind: 'open', layout }, step.workspaceId), paneCount: count }
}

/**
 * Overlay (git-integration): `content` bekommt im losen Tab den ganzen Platz. Schließen führt zurück, wo es geöffnet
 * wurde (`closeOverlay`); ein weiteres Overlay ersetzt das gezeigte und behält diesen Rückweg. Steht `content` schon
 * in einem Tab, kommt dieser nach vorn, und sein Feld wird aktiv.
 */
function openOverlay(frame: Frame, content: Content): Frame {
  const home = tabWith(frame.tabs, content)
  if (home) return openContent(frame, { type: 'open', content, edge: 'right' })
  const loose = looseTab(frame.tabs)
  const front = frontTab(frame.tabs)
  const shown = loose?.view.kind === 'open' ? loose.view.overlay : undefined
  const overlay: Overlay = shown ?? {
    ...(loose && { under: loose.view }),
    ...(front && front.id !== loose?.id && { from: front.id })
  }
  const count = frame.paneCount + 1
  const view: View = { kind: 'open', layout: layouts.single(paneIdOf(count), content), overlay }
  return inLoose({ ...frame, paneCount: count }, (tab) => settle(tab, view))
}

/** Das Overlay geht: Der lose Tab zeigt wieder, was davor war, oder schließt; der Tab davor kommt nach vorn. */
function closeOverlay(frame: Frame, tab: Tab, overlay: Overlay): Frame {
  const back = overlay.under
    ? inTab(frame, tab.id, (one) => settle(one, overlay.under!))
    : { ...frame, tabs: closeTab(frame.tabs, tab.id) }
  return overlay.from === undefined ? back : toFront(back, overlay.from)
}

/** Das Overlay des Tabs, wenn `pane` sein Feld ist. */
function overlayOf(tab: Tab | undefined, pane: PaneId): Overlay | undefined {
  const view = tab?.view
  return view?.kind === 'open' && view.overlay && view.layout.active === pane ? view.overlay : undefined
}

/** Ein Schritt für ein Feld geht an seinen Tab; Aktivieren, Teilen und Ziehen bringen ihn nach vorn. */
function inPaneTab(frame: Frame, pane: PaneId, step: Step, change: (tab: TabFrame, workspace: boolean) => TabFrame) {
  // Ohne Tab mit diesem Feld rechnet der vordere: Ein Ereignis, das nicht passt, lässt seine Ansicht.
  const tab = tabOfPane(frame.tabs, pane) ?? frontTab(frame.tabs)
  if (!tab) return frame
  const overlay = step.type === 'close-pane' || step.type === 'close' ? overlayOf(tab, pane) : undefined
  if (overlay) return closeOverlay(frame, tab, overlay)
  const forward = step.type === 'activate' || step.type === 'split' || step.type === 'move'
  return inTab(forward ? toFront(frame, tab.id) : frame, tab.id, change)
}

/**
 * Teilen, etwa „Daneben öffnen“: im Tab des Feldes oder im vorderen mit Anordnung. Ohne Anordnung vorn (eine Seite)
 * kommt ein Inhalt in den losen Tab (Entscheidung 22), ein leeres Feld in den zuletzt benutzten Workspace-Tab.
 */
function splitHere(frame: Frame, event: Extract<ViewEvent, { type: 'split' | 'splitRoot' }>): Frame {
  const home = event.content && tabWith(frame.tabs, event.content)
  if (home && home.id !== frontTab(frame.tabs)?.id)
    return openContent(frame, { type: 'open', content: event.content!, edge: event.edge })
  if (event.type === 'split' && event.pane !== undefined)
    return inPaneTab(frame, event.pane, event, (t) => apply(t, event))
  const page = !layoutOf(viewOf(frame))
  if (page && event.content) return openContent(frame, { type: 'show', content: event.content })
  const workspace = page ? retainedTab(frame.tabs) : undefined
  return inFront(workspace ? toFront(frame, workspace.id) : frame, (tab) => apply(tab, event))
}

/** Eine Session mit neuer ID (`/clear`): Ihr Feld folgt ihr in jedem Tab. */
function follow(frame: Frame, event: Extract<ViewEvent, { type: 'follow' }>): Frame {
  return frame.tabs.list.reduce(
    (current, tab) =>
      inTab(current, tab.id, (one) =>
        tab.id === frontTab(current.tabs)?.id ? apply(one, event) : followIn(one, event)
      ),
    frame
  )
}

function followIn(tab: TabFrame, event: Extract<ViewEvent, { type: 'follow' }>): TabFrame {
  const view = next(tab.view, event, paneIdOf(tab.paneCount + 1))
  return view === tab.view ? tab : { ...tab, view }
}

/** Ein fester Tab mit dem Ziel; steht es schon in einem Tab, kommt dieser nach vorn (Entscheidung 3, 15). */
function openNewTab(frame: Frame, target: TabTarget): Frame {
  if ('content' in target) {
    if (tabWith(frame.tabs, target.content)) return openContent(frame, { type: 'open', ...target, edge: 'right' })
    const count = frame.paneCount + 1
    const view: View = { kind: 'open', layout: layouts.single(paneIdOf(count), target.content) }
    return { tabs: openTab(frame.tabs, 'kept', view), paneCount: count }
  }
  const home = tabWith(frame.tabs, viewKey(target.view))
  if (home) return toFront(frame, home.id)
  return { ...frame, tabs: openTab(frame.tabs, 'kept', target.view), maximized: undefined }
}

/** Zurück und Vor: in den Tab, der schon etwas davon zeigt, sonst wie ein Öffnen (siehe `Step`). */
function restore(frame: Frame, target: View): Frame {
  if (target.kind !== 'open') return restorePage(frame, target)
  if (!target.overlay) return restoreLayout(frame, target)
  const content = activePaneOf(target)?.content
  return content ? openOverlay(frame, content) : frame
}

/**
 * Eine Seite: in ihren Tab, sonst in den vorderen, wenn er kein Workspace-Tab ist (der zeigt immer eine Anordnung),
 * sonst in den losen. Aus dem Verlauf des vorderen Tabs kommt nur, was hier bleibt (`restorableIn`, app-rahmen/96).
 */
function restorePage(frame: Frame, target: View): Frame {
  const front = frontTab(frame.tabs)
  const home = tabWith(frame.tabs, viewKey(target)) ?? (isWorkspace(front) ? undefined : front)
  if (!home) return inLoose(frame, (tab) => restoreIn(tab, target))
  return inTab(toFront(frame, home.id), home.id, (tab) => restoreIn(tab, target))
}

/** Der lose Tab, wenn er vorn steht. */
function looseOrFront(frame: Frame): Tab | undefined {
  const front = frontTab(frame.tabs)
  return front?.kind === 'loose' ? front : undefined
}

/**
 * Eine Anordnung: in den vorderen Tab, denn Zurück und Vor wirken nur dort (app-rahmen/96); ohne Tab in den losen.
 * Was dabei in einem anderen Tab steht, bleibt dort, sein Feld leer (ein Zuhause, app-rahmen/94).
 */
function restoreLayout(frame: Frame, target: Extract<View, { kind: 'open' }>): Frame {
  const front = frontTab(frame.tabs)
  const here = { ...target, layout: withoutHomesElsewhere(target.layout, frame.tabs, front?.id) }
  if (!front) return inLoose(frame, (tab) => restoreIn(tab, here))
  const restored = inFront(frame, (tab) => restoreIn(tab, here))
  // Ein leer gebliebenes Feld ist keine Änderung des Nutzers (`displaced.ts`).
  const shown = layoutOf(frontView(restored.tabs))
  const lost = shown ? displacedFrom(target.layout, here.layout, shown) : []
  return { ...restored, tabs: withDisplaced(restored.tabs, restored.tabs.front, lost) }
}

type Route<K extends Step['type']> = (frame: Frame, step: Extract<Step, { type: K }>) => Frame
/** Ein Schritt für genau ein Feld. */
type PaneStep = Extract<Step, { pane: PaneId }>
/** Ein Schritt zu einer Seite. */
type PageStep = Parameters<typeof pageView>[0]

/** Ein Schritt für ein Feld: an den Tab des Feldes, mit `change` für dessen Ansicht. */
const paneRoute =
  <S extends PaneStep>(change: (tab: TabFrame, step: S, workspace: boolean) => TabFrame) =>
  (frame: Frame, step: S): Frame =>
    inPaneTab(frame, step.pane, step, (tab, workspace) => change(tab, step, workspace))

const toPageOf = (frame: Frame, step: PageStep): Frame => toPage(frame, pageView(step))
const toBoard = (frame: Frame, step: Extract<Step, { type: 'features' | 'board' }>): Frame =>
  toPage(frame, next(grid, step, paneIdOf(frame.paneCount + 1)))
/** Board schließen und Anordnen gelten im vorderen Tab; ein fester bleibt, sein Ziel zeigt der lose (Entscheidung 23). */
function inFrontTab(frame: Frame, step: Extract<Step, { type: 'closeBoard' | 'arrange' }>): Frame {
  const front = frontTab(frame.tabs)
  if (front?.kind !== 'kept') return inFront(frame, (tab) => apply(tab, step))
  const target = next(front.view, step, paneIdOf(frame.paneCount + 1))
  if (target === front.view) return frame
  return target.kind === 'open' ? inLoose(frame, (tab) => settle(tab, target)) : toPage(frame, target)
}
const applied = paneRoute<Extract<Step, { type: 'activate' | 'replace' | 'empty-pane' | 'close' | 'move' }>>(
  (tab, step) => apply(tab, step)
)

/** Ersetzen mit einem Inhalt, der schon in einem anderen Tab steht, ändert nichts: Er hat dort sein Zuhause. */
function replaceIn(frame: Frame, step: Extract<Step, { type: 'replace' }>): Frame {
  const elsewhere = tabWith(frame.tabs, step.content, tabOfPane(frame.tabs, step.pane)?.id)
  return elsewhere ? frame : applied(frame, step)
}

/** Ein Feld in einen anderen Tab: Das Ziel kommt nach vorn, das Vergrößern endet. */
function moveToTab(frame: Frame, step: Extract<Step, { type: 'move-to-tab' }>): Frame {
  let count = frame.paneCount
  const tabs = movePaneToTab(frame.tabs, step.pane, step.tab, () => paneIdOf(++count))
  return tabs === frame.tabs ? frame : { tabs, paneCount: count, maximized: undefined }
}

/** Was ein Schritt tut, bevor `settleTabs` die Regeln der Tabs hält: je Art ein Weg. */
const ROUTES: { [K in Step['type']]: Route<K> } = {
  show: openContent,
  open: openContent,
  starting: (frame, step) =>
    looseOrFront(frame) ? inFront(frame, (tab) => apply(tab, step)) : inLoose(frame, (tab) => apply(tab, step)),
  leave: (frame) => leave(frame),
  split: splitHere,
  splitRoot: splitHere,
  follow,
  activate: applied,
  replace: replaceIn,
  'empty-pane': applied,
  close: applied,
  move: applied,
  'lock-pane': paneRoute<Extract<Step, { type: 'lock-pane' }>>((tab, step) => lockPane(tab, step.pane, step.locked)),
  'close-pane': paneRoute((tab, step, workspace) => closePane(tab, step.pane, workspace)),
  'drop-pane': paneRoute((tab, step, workspace) => dropPane(tab, step.pane, workspace)),
  'move-to-sidebar': paneRoute((tab, step, workspace) => movePaneToSidebar(tab, step.pane, workspace)),
  overlay: (frame, step) => openOverlay(frame, step.content),
  workspace: (frame) => openWorkspace(frame),
  'workspace-tab': openWorkspaceTab,
  'open-tab': openNewTab,
  'keep-tab': (frame, step) => ({ ...frame, tabs: keepTab(frame.tabs, step.tab) }),
  'front-tab': (frame, step) => toFront(frame, step.tab),
  'close-tab': (frame, step) => ({
    ...frame,
    tabs: closeTab(frame.tabs, step.tab),
    maximized: frontTab(frame.tabs)?.id === step.tab ? undefined : frame.maximized
  }),
  'move-to-tab': moveToTab,
  restore: (frame, step) => restore(frame, step.view),
  reshape: (frame, step) => inFront(frame, (tab) => reshape(tab, step.change)),
  closeBoard: inFrontTab,
  arrange: inFrontTab,
  features: toBoard,
  board: toBoard,
  grid: toPageOf,
  page: toPageOf,
  review: toPageOf,
  costs: toPageOf,
  workflows: toPageOf,
  worktree: toPageOf,
  workContext: toPageOf
}

const route = (frame: Frame, step: Step): Frame => (ROUTES[step.type] as Route<Step['type']>)(frame, step)

/**
 * Der nächste Stand nach einem Schritt. Reine Funktion: `navigate` rechnet erst alle Schritte durch, fragt dann die
 * Wächter und setzt den Stand einmal. Ändert sich nichts, bleibt der Stand derselbe.
 */
export function advance(frame: Frame, step: Step): Frame {
  const routed = route(frame, step)
  const tabs = settleTabs(routed.tabs)
  return tabs === routed.tabs ? routed : { ...routed, tabs }
}

/**
 * Eine Vorlage (`applyPreset`): Sie kommt in den vorderen Workspace-Tab, sonst den zuletzt benutzten, sonst einen
 * neuen, und übernimmt dessen Laufzeit-IDs; mit `workspaceId` gehört der Tab danach zu diesem Entwurf. Ein gespeicherter Workspace öffnet dagegen als eigener Tab
 * (`workspace-tab`, app-rahmen/93).
 */
export function workspaceFrame(frame: Frame, target: Layout | undefined, workspaceId?: string): Frame {
  const front = frontTab(frame.tabs)
  const home = isWorkspace(front) ? front : tabById(frame.tabs, frame.tabs.workspace)
  let count = frame.paneCount
  const fresh = (): PaneId => paneIdOf(++count)
  const current = home && layoutOf(home.view)
  const own = target && withoutHomesElsewhere(target, frame.tabs, home?.id)
  const layout = own ? layouts.adoptIds(own, current, fresh) : layouts.single(fresh())
  const view: View = { kind: 'open', layout }
  const tabs = home
    ? bringToFront(withTabView(frame.tabs, home.id, view), home.id)
    : openTab(frame.tabs, 'workspace', view, workspaceId)
  const linked = home && workspaceId !== undefined ? linkWorkspace(tabs, home.id, workspaceId) : tabs
  const lost = target && own ? displacedFrom(target, own, layout) : []
  return { tabs: settleTabs(withDisplaced(linked, home?.id ?? linked.front, lost)), paneCount: count }
}

/** Die Felder von `before`, die gehen: Ihr Inhalt steht danach in keinem Feld von `after` mehr. */
export function leavingOf(before: readonly Layout[], after: readonly Layout[]): PaneId[] {
  const kept = after.flatMap(layouts.panes).flatMap(({ content }) => content ?? [])
  return before
    .flatMap(layouts.panes)
    .filter(({ content }) => !content || !kept.some((one) => layouts.sameThing(one, content)))
    .map(({ id }) => id)
}

/** Was die montierten Anordnungen verlassen hat: Inhalte von `before`, die in `after` nicht mehr stehen. */
export function leftContents(before: readonly Layout[], after: readonly Layout[]): Content[] {
  const kept = after.flatMap(layouts.panes).flatMap(({ content }) => content ?? [])
  return before
    .flatMap(layouts.panes)
    .flatMap(({ content }) => (content && !kept.some((one) => layouts.sameContent(one, content)) ? [content] : []))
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

/** Die Tabelle der Remote-Branches auf `origin` in einem Feld (git-integration/11, I18). */
export function gitRemoteBranchesOf(content: Content | undefined): boolean {
  return content?.kind === 'gitRemoteBranches'
}

/** Die Datei eines Feldes. */
export function fileOf(content: Content | undefined): string | undefined {
  return content?.kind === 'file' ? content.path : undefined
}
