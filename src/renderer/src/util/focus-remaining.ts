/**
 * Der Fokus nach dem Entfernen einer Zeile, deren Knopf damit verschwunden ist: auf den Knopf `[data-remove]` der Zeile,
 * die nachrückt, sonst auf den letzten, und in einer leeren Liste auf `fallback`.
 */
export function focusRemaining(list: HTMLElement | null, at: number, fallback: HTMLElement | null): void {
  const buttons = list?.querySelectorAll<HTMLElement>('[data-remove]') ?? []
  const next = buttons[Math.min(at, buttons.length - 1)] ?? fallback
  next?.focus()
}
