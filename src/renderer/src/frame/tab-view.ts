/**
 * Was ein Schritt in einem einzelnen Tab tut (app-rahmen/92): seine `View`, das vergrößerte Feld und wie viele
 * Feld-IDs das Fenster schon vergeben hat. Reine Logik ohne Vue; welcher Tab den Schritt bekommt, entscheidet
 * `main-view.ts`, was die Ansicht daraus macht, `view-reducer.ts`.
 */
import { paneIdOf, type PaneId } from '../../../shared/pane'
import * as layouts from './layout'
import type { Content, Layout, Pane } from './layout'
import { paneShowing } from './pane-showing'
import { inLayout, layoutOf, next, type ViewEvent } from './view-reducer'
import type { View } from './view-history'

/** Ein Tab beim Rechnen: seine Ansicht; das Vergrößern gilt nur im vorderen; die Feld-IDs zählt das Fenster. */
export interface TabFrame {
  view: View
  maximized?: PaneId | undefined
  paneCount: number
}

/** Ereignisse, nach denen ein vergrößertes Feld vergrößert bleiben darf; alle anderen stellen die Anordnung wieder her. */
const keepsMaximized = new Set<ViewEvent['type']>(['show', 'open', 'replace', 'follow', 'activate'])

/** Die Ansicht steht; zeigt sie eine Anordnung, bleibt nur das aktive Feld vergrößert. */
export function settle(frame: TabFrame, view: View): TabFrame {
  const layout = layoutOf(view)
  const maximized = layout && layout.active === frame.maximized ? frame.maximized : undefined
  return { ...frame, view, maximized }
}

/** Ein Ereignis des Reducers; ändert sich nichts, bleibt der Stand derselbe. */
export function apply(frame: TabFrame, event: ViewEvent): TabFrame {
  const current = keepsMaximized.has(event.type) ? frame : { ...frame, maximized: undefined }
  const after = next(current.view, event, paneIdOf(current.paneCount + 1))
  if (after !== current.view) return settle({ ...current, paneCount: current.paneCount + 1 }, after)
  return current.maximized === frame.maximized ? frame : current
}

/** Steht `content` nur unter dem Overlay des Tabs, zeigt er wieder, was darunter steht. */
export function uncovered(tab: TabFrame, content: Content): TabFrame {
  const view = tab.view
  const under = view.kind === 'open' ? view.overlay?.under : undefined
  const shown = layoutOf(view)
  const hidden = !shown || !paneShowing(shown, content)
  return under && hidden ? settle(tab, under) : tab
}

/**
 * Zurück und Vor (app-rahmen/44): Was in der Anordnung aus dem Verlauf schon in einem Feld dieses Tabs steht, bleibt
 * dort (`adoptIds`); ist dieselbe Teilung da, behält sie ihre Anteile. Das Vergrößern endet.
 */
export function restoreIn(frame: TabFrame, target: View): TabFrame {
  const plain = { ...frame, maximized: undefined }
  if (target.kind !== 'open') return settle(plain, target)
  const before = layoutOf(frame.view)
  let count = frame.paneCount
  const adopted = layouts.adoptIds(target.layout, before, () => paneIdOf(++count))
  const layout = before && !target.restoreShares ? layouts.withSharesOf(adopted, before) : adopted
  const { restoreShares: _history, overlay: _overlay, ...view } = target
  return settle({ ...plain, paneCount: count }, { ...view, layout })
}

/**
 * Was das ✕ des Feldes tut: In einer Teilung schließt es. Allein im Workspace-Tab bleibt es als leeres Feld stehen,
 * ein leeres schließt nicht; allein im losen oder festen Tab geht es zurück, ins Board darunter oder ins Raster.
 */
function closeEventOf(view: View, workspace: boolean, pane: Pane): ViewEvent | undefined {
  const layout = layoutOf(view)
  if (layout && layout.root.kind !== 'pane') return { type: 'close', pane: pane.id }
  if (workspace) return pane.content ? { type: 'empty-pane', pane: pane.id } : undefined
  return { type: 'leave' }
}

/** Das Feld `id` in der Anordnung des Tabs, falls er eine hat. */
function paneIn(view: View, id: PaneId): Pane | undefined {
  const layout = layoutOf(view)
  return layout && layouts.paneById(layout, id)
}

/** Steht das Feld allein in seinem Tab? */
const alone = (view: View): boolean => layoutOf(view)?.root.kind === 'pane'

export function closePane(frame: TabFrame, id: PaneId, workspace: boolean): TabFrame {
  const pane = paneIn(frame.view, id)
  if (!pane || pane.locked) return frame
  const event = closeEventOf(frame.view, workspace, pane)
  return event ? apply(frame, event) : frame
}

/** Was das Feld zeigte, gibt es nicht mehr: wie ✕, nur auch für ein gesperrtes Feld. */
export function dropPane(frame: TabFrame, id: PaneId, workspace: boolean): TabFrame {
  const pane = paneIn(frame.view, id)
  if (!pane) return frame
  const event = closeEventOf(frame.view, workspace, pane)
  return event ? apply(frame, event) : frame
}

/** Was vom Feld bleibt, wenn sein Inhalt in die rechte Seitenleiste zieht. */
function sidebarEventOf(view: View, pane: PaneId, workspace: boolean): ViewEvent {
  if (!alone(view)) return { type: 'close', pane }
  return workspace ? { type: 'empty-pane', pane } : { type: 'leave' }
}

/** Gibt den Platz frei, auch wenn das Feld gerade in einem Tab dahinter wartet. */
export function movePaneToSidebar(frame: TabFrame, pane: PaneId, workspace: boolean): TabFrame {
  const moving = paneIn(frame.view, pane)
  if (!moving || moving.locked) return frame
  return apply(frame, sidebarEventOf(frame.view, pane, workspace))
}

export function lockPane(frame: TabFrame, pane: PaneId, locked: boolean): TabFrame {
  const view = inLayout(frame.view, (layout) => layouts.setPaneLocked(layout, pane, locked))
  return view === frame.view ? frame : { ...frame, view }
}

/** Die Anordnung ändert sich ohne neues Feld, etwa am Teiler. */
export function reshape(frame: TabFrame, change: (layout: Layout) => Layout): TabFrame {
  const view = inLayout(frame.view, change)
  return view === frame.view ? frame : { ...frame, view }
}
