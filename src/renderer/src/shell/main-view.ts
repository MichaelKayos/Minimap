/**
 * Was der Hauptbereich zeigt (technik/136): eine `View` als einzige Quelle.
 * Reine Logik ohne Vue: `next` liefert zu einer Ansicht und einem Ereignis die
 * nächste. Der Store `stores/view.ts` hält sie; der Verlauf (`view-history.ts`)
 * merkt sich Ansichten und setzt sie bei Zurück und Vor wieder.
 */
import type { Content, Half, Side, SplitView } from '../sessions/split-view'
import type { View } from './view-history'

type OpenView = Extract<View, { kind: 'open' }>
type Via = NonNullable<OpenView['via']>

/** Was im Hauptbereich geschieht. */
export type ViewEvent =
  /** Die erste Hälfte zeigt `content`. Ohne `keepSplit` geht eine zweite Hälfte. */
  | { type: 'show'; content: Content; keepSplit?: boolean }
  /** Aus dem Vollbild: zurück zum Board darunter, sonst ins Raster. */
  | { type: 'leave' }
  /** Die neue Session ohne ID im Vollbild. */
  | { type: 'starting' }
  /** Loslassen in der Randzone: `content` in der freien Hälfte, die die Tastatur bekommt. */
  | { type: 'split'; side: Side; content: Content }
  /** Die zweite Hälfte zeigt etwas anderes. */
  | { type: 'second'; content: Content }
  /** Ein Klick in eine Hälfte macht sie aktiv. */
  | { type: 'activate'; half: Half }
  /** ✕ einer Hälfte: Die andere wird wieder Vollbild. */
  | { type: 'close'; half: Half }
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

const withEpic = <T extends object>(view: T, epic: string | undefined): T & { epic?: string } =>
  epic ? { ...view, epic } : view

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

/** Was mit der zweiten Hälfte geschieht; ohne Teilung bleibt alles. */
function inSplit(view: View, change: (open: OpenView, second: NonNullable<OpenView['second']>) => View): View {
  return view.kind === 'open' && view.second ? change(view, view.second) : view
}

/**
 * Die nächste Ansicht. Ein Ereignis, das nicht passt, etwa „teilen“ ohne
 * Vollbild, lässt die Ansicht, wie sie ist (dasselbe Objekt).
 */
export function next(view: View, event: ViewEvent): View {
  switch (event.type) {
    case 'show': {
      const second = event.keepSplit && view.kind === 'open' ? view.second : undefined
      return withVia({ kind: 'open', primary: event.content, ...(second ? { second } : {}) }, viaOf(view))
    }
    case 'leave':
      return view.kind === 'open' || view.kind === 'starting' ? viewOfVia(view.via) : view
    case 'starting':
      return withVia({ kind: 'starting' }, viaOf(view))
    case 'split':
      if (view.kind !== 'open' || view.second) return view
      return { ...view, second: { side: event.side, content: event.content, active: 'secondary' } }
    case 'second':
      return inSplit(view, (open, second) => ({ ...open, second: { ...second, content: event.content } }))
    case 'activate':
      return inSplit(view, (open, second) =>
        second.active === event.half ? view : { ...open, second: { ...second, active: event.half } }
      )
    case 'close':
      return inSplit(view, ({ second: _second, ...open }, second) =>
        event.half === 'primary' ? { ...open, primary: second.content } : open
      )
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

/** Was die erste Hälfte zeigt; ohne Vollbild nichts. */
export function primaryOf(view: View): Content | undefined {
  return view.kind === 'open' ? view.primary : undefined
}

/** Die zweite Hälfte, falls geteilt ist. */
export function secondOf(view: View): OpenView['second'] {
  return view.kind === 'open' ? view.second : undefined
}

/** Die Session im Terminal einer Hälfte, nicht in der Leseansicht. */
export function terminalOf(content: Content | undefined): string | undefined {
  return content?.kind === 'session' && !content.reading ? content.id : undefined
}

/** Die Session in der Leseansicht einer Hälfte. */
export function readingOf(content: Content | undefined): string | undefined {
  return content?.kind === 'session' && content.reading ? content.id : undefined
}

/** Die Datei einer Hälfte. */
export function fileOf(content: Content | undefined): string | undefined {
  return content?.kind === 'file' ? content.path : undefined
}

/**
 * Die Teilung, wie `split-view.ts` sie zeichnet. Teiler und Schweben gehören
 * nicht zur Ansicht: Der Verlauf kennt sie nicht.
 */
export function splitOf(view: View, layout: { divider?: number | undefined; hovering?: Side | undefined }): SplitView {
  const second = secondOf(view)
  if (!second) return { active: 'primary', ...(layout.hovering ? { hovering: layout.hovering } : {}) }
  return {
    active: second.active,
    second: { side: second.side, content: second.content },
    ...(layout.divider === undefined ? {} : { divider: layout.divider })
  }
}
