/** Was die Autopiloten von der Bibliothek der Workflows brauchen: ihre Einträge und den Dateinamen zu einem Titel. */
import type { WorkflowListing } from '../../contract/workflows'
import { isFolderName } from '../../workflow/board-folders'
import { newestPublished } from '../newest-version'

export type Entry = WorkflowListing['items'][number]

/** Der Dateiname eines Entwurfs; `undefined`, wenn der Titel keinen gültigen ergibt. */
export function workflowFile(title: string): string | undefined {
  const name = title.trim()
  const file = name + '.bpmn'
  return name && isFolderName(file) && !file.toLowerCase().endsWith('.published.bpmn') ? file : undefined
}

/**
 * Die freie Datei für einen Workflow dieses Namens, oder warum es keine gibt. Entfernen archiviert nur, die Datei
 * bleibt; ein archivierter Workflow gibt seinen Namen darum frei, und der neue bekommt die nächste freie Datei
 * („Name 2.bpmn“). Was einen angezeigten Namen noch trägt oder sich nicht lesen lässt, behält ihn.
 */
export function freeFile(
  title: string,
  { items, problems }: Pick<WorkflowListing, 'items' | 'problems'>
): { file: string } | { reason: 'invalid' | 'taken' } {
  const first = workflowFile(title)
  if (!first) return { reason: 'invalid' }
  const same = (one: string, other: string) => one.trim().toLowerCase() === other.trim().toLowerCase()
  // Jede belegte Datei schließt höchstens einen Namen aus.
  for (let count = 1; count <= items.length + problems.length + 1; count++) {
    const file = count === 1 ? first : workflowFile(title.trim() + ' ' + String(count))
    if (!file) return { reason: 'invalid' }
    const holder = items.find((item) => same(item.file, file))
    const unreadable = problems.some(({ entry }) => same(entry, file))
    if (!holder && !unreadable) return { file }
    const keeps = !holder?.archived && (count === 1 || (holder && same(holder.name, title)))
    if (keeps) return { reason: 'taken' }
  }
  return { reason: 'taken' }
}

/** Die Workflows, aus denen ein Autopilot entstehen kann: je Workflow die neueste Fassung, ohne archivierte. */
export function usableWorkflows(items: readonly Entry[]): Entry[] {
  const hidden = new Set(items.filter((item) => item.archived && !item.version).map(({ id }) => id))
  const ids = new Set(items.filter((item) => item.version && !hidden.has(item.id)).map(({ id }) => id))
  return [...ids].flatMap((id) => newestPublished(items, id) ?? [])
}
