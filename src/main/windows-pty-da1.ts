/** Was xterm.js auf DA1 antwortet: VT100 mit erweiterten Optionen. */
export const DA1_ANSWER = '\u001b[?1;2c'

// eslint-disable-next-line no-control-regex -- Der Vorspann besteht aus Steuerfolgen.
const PROLOGUE = /^(?:\u001b\[1t|\u001b\[0?c|\u001b\[\?1004h|\u001b\[\?9001h)+$/
// eslint-disable-next-line no-control-regex -- wie oben
const DA1_QUERY = /\u001b\[0?c/g

/**
 * Der Vorspann, den das mitgelieferte ConPTY vor dem Programm schickt:
 * `ESC[1t`, dann `ESC[c ESC[?1004h ESC[?9001h` (gemessen mit node-pty
 * 1.2.0-beta.19 und `claude attach`). Besteht `data` nur daraus, gibt die
 * Funktion zurück, ob eine DA1-Abfrage dabei war, und den Rest ohne sie.
 * Sonst `undefined`: Dann ist es Ausgabe des Programms.
 */
export function conptyPrologue(data: string): { da1: boolean; rest: string } | undefined {
  if (!PROLOGUE.test(data)) return undefined
  const rest = data.replace(DA1_QUERY, '')
  return { da1: rest.length !== data.length, rest }
}
