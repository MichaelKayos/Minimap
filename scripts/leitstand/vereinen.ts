/** Angaben aus mehreren Laufdateien zusammenlegen: Jede Datei liefert nur ihren Teil. Ohne Node. */

/** Die Einträge je Schlüssel, in der Reihenfolge, in der sie kommen. */
export function grouped<T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  return groups
}

const isEmpty = (value: unknown): boolean => value === undefined || value === null || value === ''

/** Ein Eintrag aus seinen Teilen: Der spätere gilt, eine leere Angabe löscht aber keine. */
export const joined = <T extends object>(parts: readonly T[]): T =>
  Object.fromEntries(parts.flatMap((part) => Object.entries(part).filter(([, value]) => !isEmpty(value)))) as T
