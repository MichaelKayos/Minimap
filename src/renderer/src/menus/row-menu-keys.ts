/**
 * Die Ereignisse einer Zeile mit Menü in einer Seitenleiste (Studio:
 * Prototypen und Designsysteme): Klick, Enter und Leertaste öffnen; ⋯,
 * Rechtsklick, die Kontextmenütaste und Umschalt+F10 melden die Stelle des
 * Menüs. Welches Menü offen ist, hält `useAnchoredMenu` in der Liste. Ohne Vue.
 */

/** Was eine Zeile mit Menü meldet: `open` beim Öffnen, `menu` mit der Stelle des Menüs; `opener` bekommt danach den Fokus zurück. */
interface RowMenuEmit {
  (event: 'open'): void
  (event: 'menu', x: number, y: number, opener: HTMLElement): void
}

/** Was eine Taste an der Zeile tut; `undefined`: Sie bleibt bei der Liste. */
export function rowMenuKey({ key, shiftKey }: Pick<KeyboardEvent, 'key' | 'shiftKey'>): 'open' | 'menu' | undefined {
  if (key === 'Enter' || key === ' ') return 'open'
  return key === 'ContextMenu' || (key === 'F10' && shiftKey) ? 'menu' : undefined
}

/** Die Ereignisse einer Zeile mit Menü, gemeldet über ihr `emit`. */
export function rowMenuEvents(emit: RowMenuEmit): {
  menuAt: (event: MouseEvent) => void
  menuFromButton: (event: MouseEvent) => void
  keydown: (event: KeyboardEvent) => void
} {
  const menu = (x: number, y: number, opener: HTMLElement): void => emit('menu', x, y, opener)

  function menuAt(event: MouseEvent): void {
    menu(event.clientX, event.clientY, event.currentTarget as HTMLElement)
  }

  function menuFromButton(event: MouseEvent): void {
    const button = event.currentTarget as HTMLElement
    const box = button.getBoundingClientRect()
    menu(box.left, box.bottom + 4, button)
  }

  function keydown(event: KeyboardEvent): void {
    const action = rowMenuKey(event)
    if (!action) return
    event.preventDefault()
    if (action === 'open') return emit('open')
    const item = event.currentTarget as HTMLElement
    const box = item.getBoundingClientRect()
    menu(box.left + 24, box.bottom, item)
  }

  return { menuAt, menuFromButton, keydown }
}
