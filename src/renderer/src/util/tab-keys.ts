/**
 * Pfeiltasten einer Reiterleiste (`role="tablist"`): wählen reihum den nächsten Reiter und nehmen den Fokus mit. Jeder
 * Reiter trägt seinen Schlüssel als `data-tab`; in der Tab-Reihenfolge steht nur der gewählte.
 */
export function onTabKeys<Key extends string>(
  event: KeyboardEvent,
  keys: readonly Key[],
  selected: Key,
  select: (key: Key) => void
): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const step = event.key === 'ArrowRight' ? 1 : -1
  const next = keys[(keys.indexOf(selected) + step + keys.length) % keys.length]
  if (next === undefined) return
  select(next)
  if (event.currentTarget instanceof HTMLElement)
    event.currentTarget.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus()
}
