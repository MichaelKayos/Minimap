/**
 * Was der Hauptbereich zeigt (technik/136): eine `View` als einzige Quelle.
 * Reine Logik ohne Vue: `next` liefert zu einer Ansicht und einem Ereignis die
 * nächste. Der Store `stores/view.ts` hält sie; der Verlauf (`view-history.ts`)
 * merkt sich Ansichten und setzt sie bei Zurück und Vor wieder.
 *
 * Eine offene Ansicht ist eine Anordnung von Feldern (`layout.ts`, app-rahmen/37).
 * Bis app-rahmen/38 gilt weiter, was die zwei Hälften konnten: höchstens zwei
 * Felder nebeneinander. Das ältere Feld (`basePane`) ist das, das schon im
 * Vollbild war; das jüngere (`besidePane`) kam an den Rand dazu.
 */
import { byAge, type PaneId } from '../../shared/pane'
import * as layouts from './layout'
import type { Content, Layout, Pane } from './layout'
import type { View } from './view-history'

type OpenView = Extract<View, { kind: 'open' }>
type Via = NonNullable<OpenView['via']>

/** Eine Randzone beim Ziehen: Dort entsteht das zweite Feld. */
export type Side = 'left' | 'right'

/** Was im Hauptbereich geschieht. */
export type ViewEvent =
  /** Das ältere Feld zeigt `content`. Ohne `keepSplit` schließt das andere. */
  | { type: 'show'; content: Content; keepSplit?: boolean }
  /** Aus dem Vollbild: zurück zum Board darunter, sonst ins Raster. */
  | { type: 'leave' }
  /** Die neue Session ohne ID im Vollbild. */
  | { type: 'starting' }
  /** Loslassen in der Randzone: `content` im neuen Feld, das die Tastatur bekommt. Nur aus dem Vollbild. */
  | { type: 'split'; side: Side; content: Content }
  /** Das Feld zeigt etwas anderes. */
  | { type: 'replace'; pane: PaneId; content: Content }
  /** Ein Klick in ein Feld macht es aktiv. */
  | { type: 'activate'; pane: PaneId }
  /** ✕ eines Feldes: Das andere wird wieder Vollbild. Das letzte Feld schließt so nicht. */
  | { type: 'close'; pane: PaneId }
  /** Die Session hat eine neue ID (`/clear`): Ihr Feld folgt ihr. */
  | { type: 'follow'; from: string; to: string }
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

/** Das ältere Feld: das, das schon im Vollbild war, bevor geteilt wurde. */
export function basePane(view: View): Pane | undefined {
  const layout = layoutOf(view)
  return layout && layouts.panes(layout).toSorted((a, b) => byAge(a.id, b.id))[0]
}

/** Das jüngere Feld neben dem älteren, falls geteilt ist. */
export function besidePane(view: View): Pane | undefined {
  const layout = layoutOf(view)
  const base = basePane(view)
  return layout && layouts.panes(layout).find((pane) => pane.id !== base?.id)
}

/** Die Anordnung ändert sich; ist sie danach dieselbe, bleibt die Ansicht dieselbe. */
function inLayout(view: View, change: (layout: Layout) => Layout): View {
  if (view.kind !== 'open') return view
  const layout = change(view.layout)
  return layout === view.layout ? view : { ...view, layout }
}

/** Das ältere Feld zeigt `content`; ohne Anordnung entsteht eine mit dem Feld `id`. */
function show(view: View, content: Content, keepSplit: boolean, id: PaneId): View {
  const base = basePane(view)
  if (base && keepSplit && view.kind === 'open') return { ...view, layout: layouts.replace(view.layout, base.id, content) }
  return withVia({ kind: 'open', layout: layouts.single(base?.id ?? id, content) }, viaOf(view))
}

/** Teilen geht nur aus dem Vollbild: Es gibt höchstens zwei Felder (bis app-rahmen/38). */
function splitBase(view: View, side: Side, content: Content, id: PaneId): View {
  const base = basePane(view)
  if (!base || besidePane(view)) return view
  return inLayout(view, (layout) => layouts.split(layout, base.id, side, id, content))
}

/** ✕ eines Feldes: nur in einer Teilung. */
function closePane(view: View, pane: PaneId): View {
  if (!besidePane(view)) return view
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
    case 'leave':
      return view.kind === 'open' || view.kind === 'starting' ? viewOfVia(view.via) : view
    case 'starting':
      return withVia({ kind: 'starting' }, viaOf(view))
    case 'split':
      return splitBase(view, event.side, event.content, id)
    case 'replace':
      return inLayout(view, (layout) => layouts.replace(layout, event.pane, event.content))
    case 'activate':
      return inLayout(view, (layout) => layouts.activate(layout, event.pane))
    case 'close':
      return closePane(view, event.pane)
    case 'follow':
      return inLayout(view, (layout) => layouts.followSession(layout, event.from, event.to))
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
