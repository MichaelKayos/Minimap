/**
 * Tastatur einer Liste mit einem Tabstopp (rovender Tabindex): Startseite, Listen der
 * Seitenleiste, Worktrees und Ribbon. Pfeil hoch und runter gehen einen Eintrag weiter,
 * Pos1 und Ende an die Enden.
 */

/** Die Tasten, mit denen man durch die Liste geht. */
const MOVES = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End'])

/**
 * Der neue Index, oder nichts, wenn die Taste nicht dazugehört oder der Fokus nicht auf
 * einem Eintrag liegt (`index < 0`). Ohne `wrap` bleiben die Pfeile an den Enden stehen,
 * mit `wrap` laufen sie reihum (Ribbon).
 */
export function nextEntryIndex(key: string, index: number, count: number, wrap = false): number | undefined {
  if (index < 0 || count < 1 || !MOVES.has(key)) return undefined
  const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: count - 1 }[key as 'ArrowDown']
  return wrap ? (next + count) % count : Math.max(0, Math.min(next, count - 1))
}

/** ↑/↓, Pos1/Ende: der Fokus auf den Eintrag, zu dem die Taste führt; sonst bleibt das Ereignis unberührt. */
export function focusNextEntry(
  event: KeyboardEvent,
  entries: readonly HTMLElement[],
  from: HTMLElement,
  wrap = false
): void {
  const to = nextEntryIndex(event.key, entries.indexOf(from), entries.length, wrap)
  if (to === undefined) return
  event.preventDefault()
  entries[to]?.focus()
}
