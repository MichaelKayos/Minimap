/**
 * Was der Hauptbereich zeigt (technik/136): eine `View` als einzige Quelle.
 * Reine Logik ohne Vue: `next` liefert zu einer Ansicht und einem Ereignis die
 * nächste. Der Store `stores/view.ts` hält sie; der Verlauf (`view-history.ts`)
 * merkt sich Ansichten und setzt sie bei Zurück und Vor wieder.
 *
 * Eine offene Ansicht ist eine Anordnung von Feldern (`layout.ts`, app-rahmen/37):
 * beliebig viele, neben- und untereinander (app-rahmen/38). Genau eins ist aktiv.
 */
import type { PaneId } from '../../../shared/pane'
import * as layouts from './layout'
import type { Content, Edge, Layout, Pane } from './layout'
import type { View } from './view-history'

type OpenView = Extract<View, { kind: 'open' }>
type Via = NonNullable<OpenView['via']>

/** Was im Hauptbereich geschieht. */
export type ViewEvent =
  /**
   * Das aktive Feld zeigt `content`; ohne Anordnung entsteht eine mit einem
   * Feld. Ohne `keepSplit` schließen alle anderen Felder.
   */
  | { type: 'show'; content: Content; keepSplit?: boolean }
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
  /** Der äußere Rand des Hauptbereichs: `content` als Spalte oder Zeile über die ganze Höhe oder Breite. */
  | { type: 'splitRoot'; edge: Edge; content: Content }
  /**
   * Das Feld `pane` zieht an die Seite `edge` des Feldes `target` oder, mit
   * `'root'`, an den äußeren Rand (app-rahmen/40): derselbe Inhalt, dieselbe ID.
   */
  | { type: 'move'; pane: PaneId; target: PaneId | 'root'; edge: Edge }
  /** Das Feld zeigt etwas anderes. */
  | { type: 'replace'; pane: PaneId; content: Content }
  /** Ein Klick in ein Feld macht es aktiv. */
  | { type: 'activate'; pane: PaneId }
  /** ✕ eines Feldes: Sein Platz geht an den Nachbarn. Das letzte Feld schließt so nicht. */
  | { type: 'close'; pane: PaneId }
  /** Die Session hat eine neue ID (`/clear`): Ihr Feld folgt ihr. */
  | { type: 'follow'; from: string; to: string }
  /**
   * Die behaltene Anordnung kommt zurück (app-rahmen/43), so wie sie war; ein
   * Board darunter bleibt darunter.
   */
  | { type: 'arrange'; layout: Layout }
  | { type: 'grid' }
  | { type: 'list'; kind: 'archive' | 'ended' }
  /**
   * Features oder Board: unter einem Vollbild bleiben sie darunter liegen.
   * `epic`: in der Übersicht die Seite des Epics, im Board der Rückweg dorthin (workflow-board/49).
   */
  | { type: 'features'; epic?: string | undefined }
  | { type: 'board'; feature: string; epic?: string | undefined }
  /** Features und Board gehen; ein Vollbild bleibt, ohne etwas darunter. */
  | { type: 'closeBoard' }

/** Das Board unter der Ansicht, auf das „◀“ zurückführt. */
export function viaOf(view: View): Via | undefined {
  if (view.kind === 'open' || view.kind === 'starting') return view.via
  if (view.kind === 'features' || view.kind === 'board') return view
  return undefined
}

const withEpic = <T extends object>(view: T, epic: string | undefined): T & { epic?: string } => (epic ? { ...view, epic } : view)

const withVia = <T extends object>(view: T, via: Via | undefined): T & { via?: Via } => (via ? { ...view, via } : view)

/** Die Ansicht des Boards selbst, ohne Vollbild darüber. */
const viewOfVia = (via: Via | undefined): View => via ?? { kind: 'grid' }

/** Features oder Board: als Ansicht, oder unter einem Vollbild. */
function workflow(view: View, via: Via | undefined): View {
  if (view.kind === 'open' || view.kind === 'starting') {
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
function inLayout(view: View, change: (layout: Layout) => Layout): View {
  if (view.kind !== 'open') return view
  const layout = change(view.layout)
  return layout === view.layout ? view : { ...view, layout }
}

/**
 * Das Feld, in dem `content` schon steht: dieselbe Datei oder dieselbe Session,
 * als Terminal oder Leseansicht. Jede Session und jede Datei steht in höchstens
 * einem Feld (app-rahmen/39).
 */
function paneWith(layout: Layout, content: Content): Pane | undefined {
  return content.kind === 'file' ? layouts.paneOfFile(layout, content.path) : layouts.paneOfSession(layout, content.id)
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
  if (active && keepSplit && view.kind === 'open') return { ...view, layout: layouts.replace(view.layout, active.id, content) }
  return withVia({ kind: 'open', layout: layouts.single(active?.id ?? id, content) }, viaOf(view))
}

/** Öffnen, ohne zu ersetzen (terminal/35): Nur wenn das aktive Feld etwas zeigt, entsteht ein neues daneben. */
function open(view: View, content: Content, edge: Edge, id: PaneId): View {
  const active = activePaneOf(view)
  if (view.kind !== 'open' || !active?.content || paneIn(view, content)) return show(view, content, true, id)
  return { ...view, layout: layouts.split(view.layout, active.id, edge, id, content) }
}

/** ✕ eines Feldes: nur, wenn es mehr als eins gibt. */
function closePane(view: View, pane: PaneId): View {
  return inLayout(view, (layout) => layouts.close(layout, pane) ?? layout)
}

/**
 * Die nächste Ansicht. Ein Ereignis, das nicht passt, etwa „teilen“ ohne
 * Vollbild, lässt die Ansicht, wie sie ist (dasselbe Objekt). `id`: die ID,
 * die ein neues Feld bekommt, falls das Ereignis eins anlegt.
 */
export function next(view: View, event: ViewEvent, id: PaneId): View {
  switch (event.type) {
    case 'show':
      return show(view, event.content, event.keepSplit ?? false, id)
    case 'open':
      return open(view, event.content, event.edge, id)
    case 'leave':
      return view.kind === 'open' || view.kind === 'starting' ? viewOfVia(view.via) : view
    case 'starting':
      return withVia({ kind: 'starting' }, viaOf(view))
    case 'split':
      return inLayout(view, (layout) => {
        // Kein zweites Feld mit demselben Inhalt: Das bestehende wird aktiv (Ziehen auf eine Randzone verschiebt es: `move`, `stores/drag.ts`).
        const existing = event.content && paneWith(layout, event.content)
        return existing ? layouts.activate(layout, existing.id) : layouts.split(layout, event.pane ?? layout.active, event.edge, id, event.content)
      })
    case 'splitRoot':
      return inLayout(view, (layout) => {
        const existing = paneWith(layout, event.content)
        return existing ? layouts.activate(layout, existing.id) : layouts.insertRoot(layout, event.edge, id, event.content)
      })
    case 'move':
      return inLayout(view, (layout) => layouts.move(layout, event.pane, event.target, event.edge))
    case 'replace':
      return inLayout(view, (layout) => layouts.replace(layout, event.pane, event.content))
    case 'activate':
      return inLayout(view, (layout) => layouts.activate(layout, event.pane))
    case 'close':
      return closePane(view, event.pane)
    case 'follow':
      return inLayout(view, (layout) => layouts.followSession(layout, event.from, event.to))
    case 'arrange':
      return withVia({ kind: 'open', layout: event.layout }, viaOf(view))
    case 'grid':
      return { kind: 'grid' }
    case 'list':
      return { kind: event.kind }
    case 'features':
      return workflow(view, withEpic({ kind: 'features' as const }, event.epic))
    case 'board':
      return workflow(view, withEpic({ kind: 'board' as const, feature: event.feature }, event.epic))
    case 'closeBoard':
      return workflow(view, undefined)
  }
}

/**
 * `after` ersetzt `before`, etwa bei Zurück und Vor. Ist schon dieselbe
 * Teilung offen, bleiben ihre Anteile, wie sie sind; sonst gelten die von
 * `after` (aus dem Verlauf: gleich verteilt).
 */
export function keepShares(before: View, after: View): View {
  const now = layoutOf(before)
  if (after.kind !== 'open' || !now) return after
  const layout = layouts.withSharesOf(after.layout, now)
  return layout === after.layout ? after : { ...after, layout }
}

/** Die Session im Terminal eines Feldes, nicht in der Leseansicht. */
export function terminalOf(content: Content | undefined): string | undefined {
  return content?.kind === 'session' && !content.reading ? content.id : undefined
}

/** Die Session in der Leseansicht eines Feldes. */
export function readingOf(content: Content | undefined): string | undefined {
  return content?.kind === 'session' && content.reading ? content.id : undefined
}

/** Die Datei eines Feldes. */
export function fileOf(content: Content | undefined): string | undefined {
  return content?.kind === 'file' ? content.path : undefined
}
