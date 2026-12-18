/**
 * Welche Taste in der Inbox-Ansicht einen Befehl auslöst (infrastructure/27): Strg/Cmd+F und +N, Pfeile,
 * j/k, Escape und Ende; nicht in Eingabefeldern, Dialogen und Menüs, nicht beim Zusammensetzen
 * eines Zeichens und nicht mit Alt oder Umschalt. `undefined`: keine Taste der Inbox.
 */
export function inboxShortcut(event: KeyboardEvent): string | undefined {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return
  const target = event.target
  if (
    !(target instanceof HTMLElement) ||
    target.closest('dialog,input,textarea,select,[contenteditable=true],[role=menu]')
  )
    return
  if (event.ctrlKey || event.metaKey) {
    const key = event.key.toLowerCase()
    if (key === 'n' || key === 'f') return key
    return
  }
  if (['ArrowDown', 'ArrowUp', 'j', 'k', 'Escape', 'End'].includes(event.key)) return event.key
}
