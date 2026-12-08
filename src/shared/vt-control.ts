/**
 * Ohne Steuerfolgen eines Terminals: Farben, Bewegungen der Schreibmarke und
 * OSC-Folgen wie den Fenstertitel. Derselbe Ausdruck wie in
 * `stripVTControlCharacters` aus `node:util` (Node 24.22 in Electron und Node 26,
 * nach chalk/ansi-regex); hier ohne Node, damit `src/shared` ihn nutzen kann.
 * Der Gleichheitstest steht in `tests/unit/main/adapters/claude-cli/claude-cli.test.ts`.
 */
const VT_CONTROL = new RegExp(
  // OSC bis BEL, ESC \ oder ST, samt Inhalt.
  '(?:\\u001B\\][\\s\\S]*?(?:\\u0007|\\u001B\\u005C|\\u009C))' +
    // CSI und andere Folgen mit ESC oder 8-Bit-CSI.
    '|[\\u001B\\u009B][[\\]()#;?]*' +
    '(?:\\d{1,4}(?:[;:]\\d{0,4})*)?' +
    '[\\dA-PR-TZcf-nq-uy=><~]',
  'g'
)

export function stripVTControlCharacters(text: string): string {
  return text.replace(VT_CONTROL, '')
}
