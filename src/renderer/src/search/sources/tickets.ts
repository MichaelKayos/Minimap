/**
 * Die Quelle „Tickets“ (suche/03, Q12, Q25): Epics, Features und Tickets des
 * offenen Ordners. Eine Zahl allein (auch nach `#`) sucht die Nummer: `#42` trifft
 * Ticket 42 in jedem Feature. Geschlossene Tickets stehen hinten und sind
 * gekennzeichnet; archivierte fehlen wie auf dem Board.
 */
import { isArchived, isClosed } from '../../../../shared/workflow/board'
import type { Feature, Ticket, WorkflowEpic } from '../../../../shared/workflow/model'
import type { Messages } from '../../../../shared/i18n'
import type { SearchIcon } from '../../../../shared/search-icon'
import type { SearchHit, SearchSource } from '../app-search'
import { endedHit, fadedLast, rankedHits } from './ranked'

export interface TicketSearchData {
  messages: Messages
  epics: readonly Pick<WorkflowEpic, 'id' | 'title'>[]
  features: readonly Pick<Feature, 'id' | 'title'>[]
  tickets: readonly Pick<Ticket, 'path' | 'feature' | 'number' | 'title' | 'status'>[]
}

interface TicketSourceInput {
  read(): TicketSearchData
  /** Wie ein Klick: das Ticket in den Ticket-Details, das Feature im Board, das Epic auf seiner Seite. */
  open: { ticket(path: string): void; feature(id: string): void; epic(id: string): void }
}

type Kind = keyof TicketSourceInput['open']

interface Item {
  kind: Kind
  /** Pfad des Tickets, sonst die ID. */
  key: string
  title: string
  context: string
  number?: string
  closed?: boolean
}

const ICONS: Record<Kind, SearchIcon> = { epic: 'layers', feature: 'board', ticket: 'ticket' }

function itemsOf({ messages, epics, features, tickets }: TicketSearchData): Item[] {
  const featureTitle = new Map(features.map(({ id, title }) => [id, title]))
  return [
    ...epics.map(({ id, title }) => ({ kind: 'epic' as const, key: id, title, context: messages.search.hit.epic })),
    ...features.map(({ id, title }) => ({
      kind: 'feature' as const,
      key: id,
      title,
      context: messages.search.hit.feature
    })),
    ...tickets
      .filter((ticket) => !isArchived(ticket))
      .map((ticket) => ({
        kind: 'ticket' as const,
        key: ticket.path,
        title: ticket.title,
        context: featureTitle.get(ticket.feature) ?? ticket.feature,
        number: ticket.number,
        closed: isClosed(ticket) || ticket.status === 'wontfix'
      }))
  ]
}

const hitId = ({ kind, key }: Pick<Item, 'kind' | 'key'>): string => `${kind}:${key}`

function hitOf(item: Item, parts: SearchHit['parts'], messages: Messages, numberMatched = false): SearchHit {
  return {
    id: hitId(item),
    source: 'tickets',
    parts,
    ...(item.number && { number: { text: `#${item.number}`, match: numberMatched } }),
    icon: ICONS[item.kind],
    context: item.context,
    ...(item.closed && endedHit(messages.search.hit.closed))
  }
}

/** Eine Zahl allein: die Tickets mit dieser Nummer, „7“ trifft „07“. */
const isNumber = (query: string): boolean => /^\d+$/.test(query)

export function ticketSource(input: TicketSourceInput): SearchSource {
  return {
    id: 'tickets',
    search(query) {
      const data = input.read()
      const items = itemsOf(data)
      if (isNumber(query)) {
        return fadedLast(
          items
            .filter(({ number }) => number !== undefined && Number(number) === Number(query))
            .map((item) => hitOf(item, [{ text: item.title, match: false }], data.messages, true))
        )
      }
      return rankedHits(
        items,
        ({ title }) => title,
        query,
        (item, parts) => hitOf(item, parts, data.messages)
      )
    },
    open(hit) {
      const item = itemsOf(input.read()).find((one) => hitId(one) === hit.id)
      if (item) input.open[item.kind](item.key)
    }
  }
}
