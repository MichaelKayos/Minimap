/**
 * Die Tasten im Statusmenü der Ticket-Details (workflow-board/43), ohne DOM:
 * Was eine Taste bewirkt, entscheidet `statusMenuKey`; Fokus und Schließen
 * erledigt das Menü selbst.
 */

export interface StatusMenuKeyEvent {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
}

/**
 * `close`: Esc schließt und gibt den Fokus an den Knopf zurück (`returnFocus`),
 * Tab schließt ohne. `focus`: der Eintrag an `at`; das Menü rechnet außerhalb
 * der Liste ringsum (−1 ist der letzte). `undefined`: Die Taste gehört nicht dem Menü.
 */
type StatusMenuKeyAction = { kind: 'close'; returnFocus: boolean } | { kind: 'focus'; at: number } | undefined

const fixedKeys = new Map<string, (at: number) => StatusMenuKeyAction>([
  ['Escape', () => ({ kind: 'close', returnFocus: true })],
  ['Tab', () => ({ kind: 'close', returnFocus: false })],
  ['ArrowDown', (at) => ({ kind: 'focus', at: at + 1 })],
  ['ArrowUp', (at) => ({ kind: 'focus', at: at - 1 })],
  ['Home', () => ({ kind: 'focus', at: 0 })],
  ['End', () => ({ kind: 'focus', at: -1 })]
])

/** Ein einzelnes sichtbares Zeichen ohne Strg, Cmd oder Alt. */
function typedLetter(event: StatusMenuKeyEvent): string | undefined {
  if (event.key.length !== 1 || !/\S/.test(event.key)) return undefined
  if (event.ctrlKey || event.metaKey || event.altKey) return undefined
  return event.key.toLocaleLowerCase()
}

/** Das nächste Wort nach `at` (ringsum, `at` selbst zuletzt), das mit `letter` anfängt. */
function nextWithLetter(words: readonly string[], at: number, letter: string): number | undefined {
  for (let step = 1; step <= words.length; step++) {
    const next = (at + step) % words.length
    if (words[next]!.toLocaleLowerCase().startsWith(letter)) return next
  }
  return undefined
}

/**
 * Was die Taste `event` im Menü tut. `at`: der Eintrag mit dem Fokus (−1:
 * keiner), `words`: die Wörter der Einträge in ihrer Folge. Ein Buchstabe
 * springt zum nächsten Wort mit diesem Anfang.
 */
export function statusMenuKey(event: StatusMenuKeyEvent, at: number, words: readonly string[]): StatusMenuKeyAction {
  const fixed = fixedKeys.get(event.key)
  if (fixed) return fixed(at)
  const letter = typedLetter(event)
  if (letter === undefined) return undefined
  const next = nextWithLetter(words, at, letter)
  return next === undefined ? undefined : { kind: 'focus', at: next }
}
