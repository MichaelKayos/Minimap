/**
 * Der Backlog links auf der Planungsfläche als Zeilen eines Baums (releases/07, D14), ohne Vue: Epics mit ihren Features
 * und Tickets, darunter die Features ohne Epic. Folge und Priorität kommen vom Feature Backlog (`backlog.ts`), Zählen
 * und Wörter von `releases-view.ts`; hier entscheiden sich nur Suche, Filter und Aufklappen.
 */
import type { ScopeEntry } from '../../../shared/releases/model'
import { countProgress, scopeKey, ticketEntry, type TicketProgress } from '../../../shared/releases/scope'
import { epicCards, looseFeatures } from '../../../shared/workflow/backlog'
import type { Feature, Ticket } from '../../../shared/workflow/model'
import { visibleFeatures } from './feature-list'
import { ticketWord, type ReleaseSource, type TicketWord } from './releases-view'

/** Eine Zeile: ein Epic, ein Feature oder ein Ticket. */
export interface BacklogRow {
  readonly key: string
  readonly entry: ScopeEntry
  readonly title: string
  /** Die Tiefe im Baum, ab 0. */
  readonly depth: number
  /** Ob etwas darunter steht, das sich aufklappen lässt. */
  readonly foldable: boolean
  readonly open: boolean
  /** Die offenen Releases, in denen der Eintrag steht, die kleinste Version zuerst. */
  readonly versions: readonly string[]
  /** Bei Epic und Feature der Fortschritt, bei einem Ticket Nummer und Zustand. */
  readonly stand: { readonly progress: TicketProgress } | { readonly number: string; readonly state: TicketWord }
}

/** Was der Baum neben dem Board braucht. */
export interface BacklogOptions {
  readonly query: string
  /** Nur, was in keinem offenen Release steht. */
  readonly unplannedOnly: boolean
  readonly showSunset: boolean
  /** Die aufgeklappten Zeilen (`scopeKey`). */
  readonly expanded: ReadonlySet<string>
  /** Die Priorität der Features ohne Epic (`WorkflowConfig.looseFeatures`). */
  readonly looseOrder: readonly string[]
  versionsOf(entry: ScopeEntry): readonly string[]
}

interface BacklogRows {
  readonly epics: readonly BacklogRow[]
  /** Die Features ohne Epic. */
  readonly loose: readonly BacklogRow[]
}

/** Baut den Baum. Ein Treffer der Suche klappt seine Eltern auf; ein getroffenes Epic oder Feature behält alles darunter. */
export function backlogRows(source: ReleaseSource, options: BacklogOptions): BacklogRows {
  const needle = options.query.trim().toLocaleLowerCase()
  const matches = (...texts: string[]): boolean => texts.some((text) => text.toLocaleLowerCase().includes(needle))
  const shown = (entry: ScopeEntry): boolean => !options.unplannedOnly || !options.versionsOf(entry).length
  const byFeature = new Map<string, Ticket[]>()
  for (const ticket of source.tickets) {
    const group = byFeature.get(ticket.feature)
    if (group) group.push(ticket)
    else byFeature.set(ticket.feature, [ticket])
  }

  function parentRow(entry: ScopeEntry, title: string, depth: number, tickets: readonly Ticket[]) {
    return {
      key: scopeKey(entry),
      entry,
      title,
      depth,
      versions: options.versionsOf(entry),
      stand: { progress: countProgress(tickets, source) }
    }
  }

  const ticketRow = (ticket: Ticket, depth: number): BacklogRow => ({
    // Zwei Dateien können dieselbe Nummer tragen.
    key: `ticket:${ticket.path}`,
    entry: ticketEntry(ticket),
    title: ticket.title,
    depth,
    foldable: false,
    open: false,
    versions: options.versionsOf(ticketEntry(ticket)),
    stand: { number: ticket.number, state: ticketWord(ticket, source) }
  })

  /** `kept`: Das Epic darüber passt zur Suche, also bleibt das Feature stehen. */
  function featureRows({ id, title }: Feature, depth: number, kept: boolean): BacklogRow[] {
    const entry: ScopeEntry = { kind: 'feature', id }
    if (!shown(entry)) return []
    const all = byFeature.get(id) ?? []
    const hit = kept || matches(title, id)
    const below = all.filter(
      (ticket) => (hit || matches(ticket.title, `${id} #${ticket.number}`)) && shown(ticketEntry(ticket))
    )
    if (!hit && !below.length) return []
    const open = !hit || options.expanded.has(scopeKey(entry))
    const row = { ...parentRow(entry, title, depth, all), foldable: below.length > 0, open }
    return open ? [row, ...below.map((ticket) => ticketRow(ticket, depth + 1))] : [row]
  }

  const cards = epicCards({
    features: source.features,
    epics: source.epics,
    showSunset: options.showSunset,
    figuresOf: () => undefined,
    attentionOf: () => ({ needsYou: 0, running: 0 })
  })
  const epics = cards.flatMap(({ id, title, members }): BacklogRow[] => {
    const entry: ScopeEntry = { kind: 'epic', id }
    if (!shown(entry)) return []
    const hit = matches(title, id)
    const below = members.flatMap((feature) => featureRows(feature, 1, hit))
    if (!hit && !below.length) return []
    const open = !hit || options.expanded.has(scopeKey(entry))
    // Der Fortschritt zählt wie im Release: auch eingestellte Features, als verworfen (D12).
    const tickets = source.features.filter(({ epic }) => epic === id).flatMap((one) => byFeature.get(one.id) ?? [])
    const row = { ...parentRow(entry, title, 0, tickets), foldable: below.length > 0, open }
    return open ? [row, ...below] : [row]
  })
  const visible = visibleFeatures(source.features, options.showSunset)
  return { epics, loose: looseFeatures(visible, options.looseOrder).flatMap((one) => featureRows(one, 0, false)) }
}
