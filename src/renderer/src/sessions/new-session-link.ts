/**
 * Das Feld „Verknüpfen mit“ im Dialog „Neue Session“ (sessions/60) ohne Vue:
 * welche Zeilen die Liste zeigt und wie eine Wahl im Feld heißt. Die Einträge
 * sind dieselben wie in „Verknüpfen …“ (`linkGroups`), nur flach, für eine
 * Liste mit Pfeiltasten.
 */
import type { Feature, Ticket, WorkflowEpic } from '../../../shared/workflow/model'
import { linkGroups } from '../workflow/link-ticket'
import { statusLabel, statusTitle } from '../workflow/ticket-words'
import { isEpicLink, isFeatureLink, type BoardLink, type SessionLink } from './dialog-preset'

/**
 * Eine wählbare Zeile der Liste: ein Feature, das als Überschrift seiner Gruppe
 * selbst wählbar ist, oder eines seiner offenen Tickets.
 */
interface LinkRow {
  key: string
  kind: 'feature' | 'ticket'
  /**
   * Eine Überschrift, die sich nicht wählen lässt, über dem ersten Ticket: wenn
   * der Filter nur Tickets des Features trifft.
   */
  group?: string | undefined
  /** Was die Wahl bedeutet: ein Ticket nur verknüpft, ohne Wechsel der Spalte. Ein Epic lässt sich nicht wählen. */
  link: BoardLink
  /** „#03“; leer beim Feature. */
  number?: string | undefined
  title: string
  /** Statuswort und Tooltip eines Tickets; leer beim Feature. */
  statusLabel: string
  statusTitle: string
}

/**
 * Je Feature, das nicht eingestellt ist, das Feature als wählbare Überschrift
 * und seine offenen Tickets, wie der Filter sie trifft.
 */
export function linkRows(features: readonly Feature[], tickets: readonly Ticket[], query: string): LinkRow[] {
  return linkGroups(features, tickets, undefined, query).flatMap(({ feature, offerFeature, tickets: found }) => [
    ...(offerFeature
      ? [
          {
            key: `f:${feature.id}`,
            kind: 'feature' as const,
            link: { feature: feature.id },
            title: feature.title,
            statusLabel: '',
            statusTitle: ''
          }
        ]
      : []),
    ...found.map((ticket, index) => ({
      key: ticket.path,
      kind: 'ticket' as const,
      group: !offerFeature && index === 0 ? feature.title : undefined,
      link: { path: ticket.path },
      number: `#${ticket.number}`,
      title: ticket.title,
      statusLabel: statusLabel(ticket.status),
      statusTitle: statusTitle(ticket.status)
    }))
  ])
}

/**
 * Die Wahl im Feld: „Alpha“ für ein Feature, „Alpha #03 Titel“ für ein Ticket,
 * der Titel des Epics aus „Neue Session in diesem Epic“ (kosten/13); `''` ohne Wahl.
 */
export function linkLabel(
  link: SessionLink | undefined,
  features: readonly Pick<Feature, 'id' | 'title'>[],
  tickets: readonly Pick<Ticket, 'path' | 'feature' | 'number' | 'title'>[],
  epics: readonly Pick<WorkflowEpic, 'id' | 'title'>[] = []
): string {
  if (!link) return ''
  if (isEpicLink(link)) return epics.find(({ id }) => id === link.epic)?.title ?? link.epic
  const titleOf = (id: string): string => features.find((feature) => feature.id === id)?.title ?? id
  if (isFeatureLink(link)) return titleOf(link.feature)
  const ticket = tickets.find(({ path }) => path === link.path)
  return ticket ? `${titleOf(ticket.feature)} #${ticket.number} ${ticket.title}` : link.path
}
