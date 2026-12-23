/**
 * Die Priorität im Feature Backlog (Q87, Q93), als reine Funktionen, wie sie Ticket 60 nach `src/shared/workflow/`
 * bringt: Listen von IDs in `workflow.json` (`epics[].features`, `looseFeatures`); was in keiner Liste steht, kommt ans
 * Ende, alphabetisch nach Titel.
 */

export interface Priority {
  /** Reihenfolge der Epics (heute schon die Liste `epics`). */
  epics: string[]
  /** Je Epic die Reihenfolge seiner Features (`epics[].features`). */
  features: Record<string, string[]>
  /** Features ohne Epic (`looseFeatures`). */
  loose: string[]
}

export const emptyPriority = (): Priority => ({ epics: [], features: {}, loose: [] })

/** Gelistete in Listenreihenfolge, dann der Rest alphabetisch nach Titel. */
export function ordered<T extends { id: string; title: string }>(items: readonly T[], list: readonly string[]): T[] {
  const rank = new Map(list.map((id, index) => [id, index]))
  return [...items].sort((a, b) => {
    const ra = rank.get(a.id) ?? Infinity
    const rb = rank.get(b.id) ?? Infinity
    return ra !== rb ? ra - rb : a.title.localeCompare(b.title)
  })
}

/** Die Liste mit `id` an Position `to`. */
export function moved(list: readonly string[], id: string, to: number): string[] {
  const rest = list.filter((one) => one !== id)
  const at = Math.max(0, Math.min(to, rest.length))
  return [...rest.slice(0, at), id, ...rest.slice(at)]
}

/** Eine Stelle nach oben (`-1`) oder unten (`+1`); am Rand bleibt sie. */
export function shifted(list: readonly string[], id: string, delta: -1 | 1): string[] {
  const from = list.indexOf(id)
  return from < 0 ? [...list] : moved(list, id, from + delta)
}
