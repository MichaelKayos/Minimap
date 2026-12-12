/**
 * Tastatur der Menüs der Oberfläche, ohne Oberfläche: was eine Taste am Knopf
 * und im offenen Menü tut. Es gilt für die Menüs an einem Knopf
 * (`usePopupMenu`) und für die Kontextmenüs (`ContextMenu.vue`).
 */

type Keys = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>

/** Am Knopf: Pfeil runter, Enter und Leertaste öffnen beim gewählten Eintrag, Pfeil hoch beim letzten. */
export function menuToggleKey(key: string): 'current' | 'last' | undefined {
  if (key === 'ArrowDown' || key === 'Enter' || key === ' ') return 'current'
  if (key === 'ArrowUp') return 'last'
  return undefined
}

/**
 * Im offenen Menü: Esc schließt (der Fokus geht an den Knopf), Tab verlässt
 * es, Pfeile laufen im Kreis, Pos1 und Ende springen an den Rand. Mit `words`
 * springt ein Buchstabe zum nächsten Eintrag mit diesem Anfang.
 * `at`: der Eintrag mit dem Fokus, `-1` für keinen.
 */
type MenuKey = { kind: 'close' } | { kind: 'leave' } | { kind: 'focus'; index: number }

export function menuKey(event: Keys, at: number, count: number, words?: readonly string[]): MenuKey | undefined {
  const wrap = (index: number): number => (index + count) % count
  switch (event.key) {
    case 'Escape':
      return { kind: 'close' }
    case 'Tab':
      return { kind: 'leave' }
    case 'ArrowDown':
      return { kind: 'focus', index: wrap(at + 1) }
    // Ohne Fokus im Menü (`at` ist -1) beim letzten Eintrag.
    case 'ArrowUp':
      return { kind: 'focus', index: wrap(at < 0 ? -1 : at - 1) }
    case 'Home':
      return { kind: 'focus', index: 0 }
    case 'End':
      return { kind: 'focus', index: wrap(-1) }
  }
  if (!words || event.key.length !== 1 || !/\S/.test(event.key) || event.ctrlKey || event.metaKey || event.altKey)
    return undefined
  // Tippen springt zum nächsten Wort mit diesem Anfang.
  const letter = event.key.toLocaleLowerCase()
  for (let step = 1; step <= words.length; step++) {
    const next = (at + step) % words.length
    if (words[next]!.toLocaleLowerCase().startsWith(letter)) return { kind: 'focus', index: next }
  }
  return undefined
}
