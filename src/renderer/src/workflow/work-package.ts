import { epicLabel } from '../../../shared/workflow/backlog'
import { isArchived, isClosed } from '../../../shared/workflow/board'
import type { Feature, Ticket, WorkflowEpic } from '../../../shared/workflow/model'

type Item = Pick<Ticket, 'path' | 'feature' | 'title' | 'number' | 'status'>
type Group = Pick<Feature, 'id' | 'title' | 'epic' | 'sunset'> & { tickets: Item[] }

/** Nur Pfade werden ausgewählt. Neue Tickets erweitern eine frühere Auswahl nicht. */
export function packageGroups(
  features: readonly Omit<Group, 'tickets'>[],
  tickets: readonly Item[],
  epics: readonly WorkflowEpic[]
) {
  const byFeature = new Map<string, Item[]>()
  for (const ticket of tickets) {
    if (isClosed(ticket) || isArchived(ticket)) continue
    const list = byFeature.get(ticket.feature) ?? []
    list.push(ticket)
    byFeature.set(ticket.feature, list)
  }
  const groups = new Map<string, { title: string; features: Group[]; tickets: Item[] }>()
  for (const feature of features) {
    const open = byFeature.get(feature.id)
    if (!open || feature.sunset) continue
    const group = groups.get(feature.epic) ?? { title: epicLabel(feature, epics) ?? '', features: [], tickets: [] }
    group.features.push({ ...feature, tickets: open })
    group.tickets.push(...open)
    groups.set(feature.epic, group)
  }
  return [...groups.values()]
}

export function selectionState(items: readonly Item[], selected: ReadonlySet<string>) {
  const count = items.filter((item) => selected.has(item.path)).length
  return { checked: count > 0 && count === items.length, indeterminate: count > 0 && count < items.length }
}
