/**
 * Die Zeile zum Kopieren im Teil „Aufruf“ (cli-aufrufe/10, Q24): unter Windows in PowerShell-Schreibweise (ab
 * PowerShell 7.3, die Argumente mit `"` unverändert an ein Programm gibt), sonst wie eine POSIX-Shell. Rein, ohne Vue.
 * Platzhalter (`<model>`) und Gekürztes (`…`) stehen wie in der Vorschau, in Anführungszeichen, wo die Shell sie sonst
 * deuten würde.
 */
type CopyShell = 'powershell' | 'posix'

interface CopyCall {
  program: string
  env: readonly { name: string; value: string }[]
  args: readonly string[]
  /** `<prompt>`, wenn die Eingabe auf stdin geht; sonst leer. */
  stdin: string
}

/** Die Schreibweise je System (`api.host.id`). */
export const shellOf = (host: string): CopyShell => (host === 'win32' ? 'powershell' : 'posix')

/** Ein Wort für eine POSIX-Shell: leer als `''`, mit Leerraum oder Sonderzeichen in einfachen Anführungszeichen. */
function posixWord(word: string): string {
  if (/^[\w@%+=:,./…-]+$/.test(word)) return word
  return "'" + word.replaceAll("'", "'\\''") + "'"
}

/**
 * Ein Wort für PowerShell: einfache Wörter bleiben, sonst in einfachen Anführungszeichen (auch die typografischen
 * verdoppelt). `--` steht immer in Anführungszeichen, sonst nimmt PowerShell es als Ende der Parameter; ein Flag mit
 * `.` oder `:` ebenso, sonst trennt Windows PowerShell es.
 */
function powershellWord(word: string): string {
  const plain = /^[\w.\\/:=+-]+$/.test(word) && word !== '--' && !(/^-/.test(word) && /[.:=\\/]/.test(word))
  if (plain) return word
  return "'" + word.replace(/['‘’‚‛]/g, '$&$&') + "'"
}

function posixLine({ program, env, args, stdin }: CopyCall): string {
  const words = [
    ...env.map(({ name, value }) => name + '=' + posixWord(value)),
    posixWord(program),
    ...args.map(posixWord)
  ]
  return words.join(' ') + (stdin ? ' < ' + posixWord(stdin) : '')
}

function powershellLine({ program, env, args, stdin }: CopyCall): string {
  const variables = env.map(({ name, value }) => `$env:${name}=${"'" + value.replace(/['‘’‚‛]/g, '$&$&') + "'"}; `)
  const input = stdin ? powershellWord(stdin) + ' | ' : ''
  return variables.join('') + input + ['&', powershellWord(program), ...args.map(powershellWord)].join(' ')
}

export const copyLine = (call: CopyCall, shell: CopyShell): string =>
  shell === 'powershell' ? powershellLine(call) : posixLine(call)
