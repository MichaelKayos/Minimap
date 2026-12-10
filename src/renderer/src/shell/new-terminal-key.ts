/**
 * Das Kürzel „Neues Terminal“ (terminal/46, Entscheidung 17): Strg+Umschalt+`
 * unter Windows und Linux, ⌃⇧` unter macOS. Erkannt an der Lage der Taste
 * (`Backquote`, links neben der 1), nicht am Zeichen: Auf deutscher Tastatur
 * liegt dort `^`, und ` ist eine Akzent-Taste. Das Menü zeigt das Kürzel nur.
 */
type Press = Pick<KeyboardEvent, 'type' | 'code' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey' | 'repeat'>

export function opensNewTerminal(press: Press): boolean {
  return (
    press.type === 'keydown' &&
    press.code === 'Backquote' &&
    press.ctrlKey &&
    press.shiftKey &&
    !press.altKey &&
    !press.metaKey &&
    !press.repeat
  )
}
