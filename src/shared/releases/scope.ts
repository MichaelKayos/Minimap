/**
 * Was zu einem Release gehört und wie weit es ist: löst Umfang und Ticket-Listen gegen das Board auf (D3, D5), zählt
 * den Fortschritt (D12, nach dem Veröffentlichen fest: D30), in wie vielen offenen Releases ein Ticket (D10) und in welchen ein Eintrag steht. Rein.
 */
import type { EntryPath } from '../brands'
import { isArchived, isDone } from '../workflow/board'
import type { Feature, Ticket, WorkflowEpic } from '../workflow/model'
import { compareVersions } from '../util/semver'
import { isOpenRelease, type Release, type ScopeEntry } from './model'

/** Der Teil des Boards, gegen den ein Release aufgelöst wird. */
export interface ReleaseBoard {
  readonly features: readonly Pick<Feature, 'id' | 'epic' | 'sunset'>[]
  readonly tickets: readonly Ticket[]
  /** Die eingetragenen Epics (`WorkflowConfig.epics`): Eines ohne Features gibt es auch, nur ohne Tickets. */
  readonly epics: readonly Pick<WorkflowEpic, 'id'>[]
}

/** Ein Eintrag mit seinem Ziel. Ohne `found` heißt er „nicht gefunden“ und hat keine Tickets. */
interface ResolvedEntry extends ScopeEntry {
  readonly found: boolean
  readonly tickets: readonly Ticket[]
}

/** Löst die Einträge in ihrer Reihenfolge auf; ein Epic umfasst die Features mit `epic: "<id>"` in ihrer `spec.md`. */
export function resolveEntries(entries: readonly ScopeEntry[], board: ReleaseBoard): ResolvedEntry[] {
  const ticketsIn = (features: ReadonlySet<string>): Ticket[] =>
    board.tickets.filter((ticket) => features.has(ticket.feature))
  return entries.map(({ kind, id }) => {
    if (kind === 'ticket') {
      // Wie bei `Blocked by`: Tragen zwei Dateien dieselbe Nummer, gilt die erste.
      const ticket = board.tickets.find((one) => ticketEntry(one).id === id)
      return { kind, id, found: !!ticket, tickets: ticket ? [ticket] : [] }
    }
    const members = board.features.filter((feature) => (kind === 'epic' ? feature.epic : feature.id) === id)
    const listed = kind === 'epic' && board.epics.some((epic) => epic.id === id)
    return {
      kind,
      id,
      found: listed || members.length > 0,
      tickets: ticketsIn(new Set(members.map((feature) => feature.id)))
    }
  })
}

/** Der Eintrag, der genau dieses Ticket meint; seine `id` ist `<bereich>/NN`, wie in `shipped`. */
export const ticketEntry = ({ feature, number }: Pick<Ticket, 'feature' | 'number'>): ScopeEntry => ({
  kind: 'ticket',
  id: `${feature}/${number}`
})

/** Löst Ticket-Kennungen `<bereich>/NN` auf, wie sie in `shipped` und `follow_ups` stehen; jede einmal. */
export const resolveTickets = (ids: readonly string[], board: ReleaseBoard): ResolvedEntry[] =>
  resolveEntries(
    [...new Set(ids)].map((id) => ({ kind: 'ticket', id })),
    board
  )

/** Die Einträge, die für ein Release gelten: `shipped`, sobald es veröffentlicht ist, sonst der Umfang (Festlegung 7). */
export const releaseEntries = (
  release: Pick<Release, 'status' | 'scope' | 'shipped'>,
  board: ReleaseBoard
): ResolvedEntry[] =>
  release.status === 'released' ? resolveTickets(release.shipped, board) : resolveEntries(release.scope, board)

/** Die Tickets mehrerer Einträge, jedes einmal. */
export const ticketsOf = (entries: readonly ResolvedEntry[]): Ticket[] => [
  ...new Map(entries.flatMap(({ tickets }) => tickets.map((ticket) => [ticket.path, ticket] as const))).values()
]

/** Zahlen für „12 von 30 Tickets erledigt“ und „2 verworfen“. */
export interface TicketProgress {
  readonly done: number
  /** Der Nenner, ohne die verworfenen. */
  readonly total: number
  /** `wontfix`, archiviert ohne erledigt zu sein, oder in einem eingestellten Feature (D12). */
  readonly discarded: number
}

/** Der Fortschritt eines veröffentlichten Releases: fest, ohne Nenner und ohne den Stand der Tickets (D30). */
export interface ShippedProgress {
  /** So viele Tickets nennt `shipped`, auch verworfene und solche, die es nicht mehr gibt. */
  readonly shipped: number
}

/** Die Tickets, die im Nenner zählen, also ohne die verworfenen (`TicketProgress.discarded`, D12). */
export function countedTickets(tickets: readonly Ticket[], { features }: Pick<ReleaseBoard, 'features'>): Ticket[] {
  const sunset = new Set(features.filter((feature) => feature.sunset).map(({ id }) => id))
  return tickets.filter(
    (ticket) => !sunset.has(ticket.feature) && ticket.status !== 'wontfix' && (!isArchived(ticket) || isDone(ticket))
  )
}

/** Der Fortschritt über `tickets`, etwa die eines Epics oder Features im Umfang. */
export function countProgress(tickets: readonly Ticket[], board: Pick<ReleaseBoard, 'features'>): TicketProgress {
  const counted = countedTickets(tickets, board)
  return { done: counted.filter(isDone).length, total: counted.length, discarded: tickets.length - counted.length }
}

/**
 * Der Fortschritt eines Releases: veröffentlicht die Zahl aus `shipped` (jede Kennung einmal), sonst gezählt über den
 * lebendigen Umfang; `missing`: so viele Einträge sind „nicht gefunden“.
 */
export function releaseProgress(
  release: Pick<Release, 'status' | 'scope' | 'shipped'>,
  board: ReleaseBoard
): (TicketProgress & { readonly missing: number }) | ShippedProgress {
  if (release.status === 'released') return { shipped: new Set(release.shipped).size }
  const entries = resolveEntries(release.scope, board)
  return { ...countProgress(ticketsOf(entries), board), missing: entries.filter(({ found }) => !found).length }
}

/** Je Ticketpfad, in wie vielen offenen Releases es steht; ein Ticket in keinem fehlt (D10, D13). */
export function openReleaseCounts(
  releases: readonly Pick<Release, 'status' | 'scope'>[],
  board: ReleaseBoard
): Map<EntryPath, number> {
  const counts = new Map<EntryPath, number>()
  for (const release of releases.filter(isOpenRelease)) {
    for (const { path } of ticketsOf(resolveEntries(release.scope, board)))
      counts.set(path, (counts.get(path) ?? 0) + 1)
  }
  return counts
}

/** Zwei Einträge meinen dasselbe Ziel, wenn dieser Schlüssel gleich ist. */
export const scopeKey = ({ kind, id }: ScopeEntry): string => `${kind}:${id}`

/**
 * Sagt je Eintrag, in welchen offenen Releases er steht, die kleinste Version zuerst (Festlegung 15): selbst oder über
 * sein Feature oder Epic, nie über einzelne seiner Tickets.
 */
export function openVersions(
  releases: readonly Pick<Release, 'version' | 'status' | 'scope'>[],
  { features }: Pick<ReleaseBoard, 'features'>
): (entry: ScopeEntry) => readonly string[] {
  const open = releases
    .filter(isOpenRelease)
    .map(({ version, scope }) => ({ version, keys: new Set(scope.map(scopeKey)) }))
    .sort((a, b) => compareVersions(a.version, b.version))
  const epics = new Map(features.map(({ id, epic }) => [id, epic]))
  return (entry) => {
    const feature = entry.kind === 'ticket' ? entry.id.slice(0, entry.id.lastIndexOf('/')) : entry.id
    const epic = entry.kind === 'epic' ? undefined : epics.get(feature)
    const holders = [
      scopeKey(entry),
      ...(entry.kind === 'ticket' ? [scopeKey({ kind: 'feature', id: feature })] : []),
      ...(epic ? [scopeKey({ kind: 'epic', id: epic })] : [])
    ]
    return open.filter(({ keys }) => holders.some((key) => keys.has(key))).map(({ version }) => version)
  }
}
