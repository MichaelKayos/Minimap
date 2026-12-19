/** Entscheidungen der Verknüpfungen eines Arbeitsstands (M15, Ticket 57). */
import { validRef, type LinkKind, type LinkView } from '../../../shared/work-contexts/links'

/** Übernehmen: eine geänderte Datei oder eine aktuelle aus einer anderen Arbeitskopie. */
export function adoptable(link: LinkView): boolean {
  return link.status === 'changed' || (!link.here && link.status === 'current')
}

/** Ein Zustand, der nach dem Nutzer verlangt, steht hervorgehoben. */
export function emphasized(link: LinkView): boolean {
  return link.status === 'changed' || link.status === 'missing'
}

/** Was eine Verknüpfung zeigt: Nummer und Titel des Tickets, Titel des Features, sonst ihr Verweis. */
interface BoardNames {
  tickets: readonly { path: string; number: string | number; title: string }[]
  features: readonly { path: string; title: string }[]
}

export function linkLabel(link: Pick<LinkView, 'kind' | 'ref'>, board: BoardNames): string {
  if (link.kind === 'ticket') {
    const ticket = board.tickets.find((item) => item.path === link.ref)
    if (ticket) return `${ticket.number} · ${ticket.title}`
  }
  if (link.kind === 'feature') return board.features.find((item) => item.path === link.ref)?.title ?? link.ref
  return link.ref
}

/**
 * Das eine Feld „Ticket, Feature oder Branch“ beim Anlegen (Clickdummy `create`): ein Ticket oder
 * Feature des Boards nach Pfad oder angezeigtem Namen, sonst ein gültiger Branchname. Leer oder
 * ungültig: keine Verknüpfung.
 */
export function refFromInput(input: string, board: BoardNames): { kind: LinkKind; ref: string } | undefined {
  const value = input.trim()
  if (!value) return undefined
  const ticket = board.tickets.find(
    (item) => item.path === value || linkLabel({ kind: 'ticket', ref: item.path }, board) === value
  )
  if (ticket) return { kind: 'ticket', ref: ticket.path }
  const feature = board.features.find((item) => item.path === value || item.title === value)
  if (feature) return { kind: 'feature', ref: feature.path }
  return validRef('branch', value) ? { kind: 'branch', ref: value } : undefined
}
