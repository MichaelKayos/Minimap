/**
 * Was die Übersicht der Whiteboards zeigt (whiteboards/03, Spec Entscheidung 2): Suche und
 * Ansicht wirken zusammen. Die Ansicht trägt dieselben Schlüssel wie die persönliche
 * Priorisierung (`views` der Bibliothek): `all`, `ungrouped` oder eine Gruppen-ID
 * (whiteboards/04). Eine Gruppe zeigt nur die ihr direkt zugeordneten Boards (Entscheidung 14).
 * Archivierte Boards stehen in keiner dieser Ansichten.
 */

/** Die festen Ansichten der Übersicht; dazu kommt je Gruppe ihre ID. */
const OVERVIEW_VIEWS = ['all', 'ungrouped'] as const

/** Eine feste Ansicht oder die ID einer Gruppe. */
export type OverviewView = (typeof OVERVIEW_VIEWS)[number] | (string & {})

/** Ob die Ansicht eine der festen ist und keine Gruppe. */
const isFixedView = (view: OverviewView): view is (typeof OVERVIEW_VIEWS)[number] =>
  (OVERVIEW_VIEWS as readonly string[]).includes(view)

/**
 * Die Ansicht, die gilt: Eine Gruppe, die es im Bereich nicht (mehr) gibt, etwa nach dem
 * Auflösen oder einem Wechsel des Bereichs, fällt auf „Alle Whiteboards“ zurück.
 */
export const shownView = (view: OverviewView, groups: readonly { id: string }[]): OverviewView =>
  isFixedView(view) || groups.some((group) => group.id === view) ? view : 'all'

/** Was die Übersicht von einem Board wissen muss. */
interface FilterableBoard {
  name: string
  archived: boolean
  group?: string | undefined
}

interface OverviewFilter {
  query: string
  view: OverviewView
}

/**
 * Was die Übersicht zeigt: Kacheln, keine Boards im Bereich (`empty`) oder Boards, von denen
 * Suche und Ansicht keines übrig lassen (`noMatch`). So bleiben beide Fälle unterscheidbar.
 */
type OverviewResult<B> = { kind: 'boards'; boards: B[] } | { kind: 'empty' } | { kind: 'noMatch' }

/** Ob das Board in der Ansicht steht; archivierte prüft `overviewResult`. */
export const inView = (board: FilterableBoard, view: OverviewView): boolean =>
  view === 'all' || (view === 'ungrouped' ? board.group === undefined : board.group === view)

/** Trifft der Name die Suche? Groß- und Kleinschreibung zählt nicht, Leerraum am Rand auch nicht. */
export function matchesQuery(name: string, query: string): boolean {
  const wanted = query.trim().toLocaleLowerCase()
  return wanted === '' || name.toLocaleLowerCase().includes(wanted)
}

/** Die Boards der Ansicht, die die Suche treffen, in der Reihenfolge der Bibliothek. */
export function overviewResult<B extends FilterableBoard>(
  boards: readonly B[],
  filter: OverviewFilter
): OverviewResult<B> {
  const active = boards.filter((board) => !board.archived)
  if (active.length === 0) return { kind: 'empty' }
  const shown = active.filter((board) => inView(board, filter.view) && matchesQuery(board.name, filter.query))
  return shown.length > 0 ? { kind: 'boards', boards: shown } : { kind: 'noMatch' }
}
