/**
 * Der Ansichtszustand des Bausteins `architecture` (agent-driven-interactions/50): welche Sicht gezeigt wird, der
 * Weg dorthin, die Auswahl und der Zoom. Er liegt nur in der Oberfläche, getrennt vom Modell, und geht nie an den
 * Hauptprozess: Navigieren ist keine Antwort. Zurück führt in die Sicht, aus der der Nutzer kam, mit der Auswahl
 * von dort, auch wenn sie keine Elternsicht ist (Landschaft, Ablauf, Deployment).
 */
import type { C4Model, C4View } from '../../../shared/interactions/c4/model'
import type { C4ResolvedView } from '../../../shared/interactions/c4/resolve'

/** Eine verlassene Sicht im Verlauf, mit der Auswahl, die dort galt. */
interface C4Visit {
  viewId: string
  selectedId?: string
}

export interface C4Navigation {
  viewId: string
  /** Die verlassenen Sichten, die letzte zuletzt. */
  visits: C4Visit[]
  selectedId?: string
  /** Der Maßstab der Zeichnung, 0,5 bis 2 in Schritten von 0,25. */
  zoom: number
}

const ZOOM_STEP = 0.25
const ZOOM_MIN = 0.5
const ZOOM_MAX = 2

/** Die Ausgangssicht: der Systemkontext, wenn das Modell einen hat, sonst die erste Sicht. */
export function startView(model: C4Model): C4Navigation {
  const first = model.views.find((view) => view.kind === 'context') ?? model.views[0]
  return { viewId: first?.id ?? '', visits: [], zoom: 1 }
}

/** Die IDs der verlassenen Sichten, die älteste zuerst. */
export const historyOf = (nav: C4Navigation): string[] => nav.visits.map((visit) => visit.viewId)

/** Wechselt in `viewId` und merkt sich die gezeigte Sicht samt Auswahl; dieselbe Sicht ändert nichts. */
export function openView(nav: C4Navigation, viewId: string): C4Navigation {
  if (viewId === nav.viewId) return nav
  const visit = { viewId: nav.viewId, ...(nav.selectedId !== undefined && { selectedId: nav.selectedId }) }
  return { viewId, visits: [...nav.visits, visit], zoom: nav.zoom }
}

/** Zurück in die zuletzt verlassene Sicht mit ihrer Auswahl; ohne Verlauf bleibt alles, wie es ist. */
export function backView(nav: C4Navigation): C4Navigation {
  const last = nav.visits.at(-1)
  if (!last) return nav
  return { ...last, visits: nav.visits.slice(0, -1), zoom: nav.zoom }
}

/** Wählt ein Element der Sicht; `undefined` hebt die Auswahl auf. */
export function selectElement(nav: C4Navigation, elementId: string | undefined): C4Navigation {
  const { selectedId: _old, ...rest } = nav
  return elementId === undefined ? rest : { ...rest, selectedId: elementId }
}

/** Ein Schritt größer (`1`) oder kleiner (`-1`), in den Grenzen; `0` setzt auf 100 %. */
export function zoomBy(nav: C4Navigation, direction: -1 | 0 | 1): C4Navigation {
  const zoom = direction === 0 ? 1 : nav.zoom + direction * ZOOM_STEP
  return { ...nav, zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)) }
}

export const canZoom = (nav: C4Navigation, direction: -1 | 1): boolean =>
  direction > 0 ? nav.zoom < ZOOM_MAX : nav.zoom > ZOOM_MIN

const viewOf = (model: C4Model, id: string): C4View | undefined => model.views.find((view) => view.id === id)

/** Die Sicht eine Ebene tiefer, deren Mittelpunkt `elementId` ist; `undefined`, wenn das Modell keine hat. */
export function childViewOf(model: C4Model, shown: C4ResolvedView, elementId: string): C4View | undefined {
  return shown.childViews.map((id) => viewOf(model, id)).find((view) => view?.scope === elementId)
}

/** Die Sichten eine Ebene höher, direkt erreichbar. */
export const parentViewsOf = (model: C4Model, shown: C4ResolvedView): C4View[] =>
  shown.parentViews.flatMap((id) => viewOf(model, id) ?? [])
