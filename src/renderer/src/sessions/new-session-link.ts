/**
 * Das Feld „Verknüpfen mit“ im Dialog „Neue Session“ (sessions/60) ohne Vue:
 * welche Zeilen die Liste zeigt und wie eine Wahl im Feld heißt. Die Einträge
 * sind dieselben wie in „Verknüpfen …“ (`linkGroups`), nur flach, für eine
 * Liste mit Pfeiltasten.
 */
import type { Feature, Ticket } from '../../../shared/workflow/model'
import { m } from '../composables/use-i18n'
import { linkGroups } from '../workflow/link-ticket'
import { statusLabel, statusTitle } from '../workflow/ticket-words'
import { isFeatureLink, type SessionLink } from './dialog-preset'

/** Eine Zeile der Liste: das Feature selbst (ohne `number`) oder eines seiner offenen Tickets. */
interface LinkRow {
  key: string
  /** Der Name des Features über der ersten Zeile seiner Gruppe. */
  group?: string | undefined
  /** Was die Wahl bedeutet: ein Ticket nur verknüpft, ohne Wechsel der Spalte. */
  link: SessionLink
  /** „#03“; fehlt beim Feature selbst. */
  number?: string | undefined
  title: string
  /** Statuswort und Tooltip eines Tickets; beim Feature selbst leer. */
  statusLabel: string
  statusTitle: string
}

/** Je Feature, das nicht eingestellt ist, das Feature selbst und seine offenen Tickets, wie der Filter sie trifft. */
export function linkRows(features: readonly Feature[], tickets: readonly Ticket[], query: string): LinkRow[] {
  return linkGroups(features, tickets, undefined, query).flatMap(({ feature, offerFeature, tickets: found }) => {
    const rows: Omit<LinkRow, 'group'>[] = [
      ...(offerFeature
        ? [
            {
              key: `f:${feature.id}`,
              link: { feature: feature.id },
              title: m().workflow.links.wholeFeature,
              statusLabel: '',
              statusTitle: ''
            }
          ]
        : []),
      ...found.map((ticket) => ({
        key: ticket.path,
        link: { path: ticket.path },
        number: `#${ticket.number}`,
        title: ticket.title,
        statusLabel: statusLabel(ticket.status),
        statusTitle: statusTitle(ticket.status)
      }))
    ]
    return rows.map((row, index) => ({ ...row, group: index === 0 ? feature.title : undefined }))
  })
}

/** Die Wahl im Feld: „Alpha“ für ein Feature, „Alpha #03 Titel“ für ein Ticket; `''` ohne Wahl. */
export function linkLabel(
  link: SessionLink | undefined,
  features: readonly Pick<Feature, 'id' | 'title'>[],
  tickets: readonly Pick<Ticket, 'path' | 'feature' | 'number' | 'title'>[]
): string {
  if (!link) return ''
  const titleOf = (id: string): string => features.find((feature) => feature.id === id)?.title ?? id
  if (isFeatureLink(link)) return titleOf(link.feature)
  const ticket = tickets.find(({ path }) => path === link.path)
  return ticket ? `${titleOf(ticket.feature)} #${ticket.number} ${ticket.title}` : link.path
}
