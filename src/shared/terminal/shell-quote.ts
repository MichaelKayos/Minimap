/**
 * Ein absoluter Pfad in der Schreibweise einer Shell, für das Ziehen von Dateien
 * und Ordnern in eine Shell (terminal/61, Plan `.scratch/terminal/specs/shell.md`,
 * Entscheidung 24). Immer in Anführungszeichen, so dass die Shell den Pfad als
 * ein Wort liest und nichts darin auflöst. Fälle in `fixtures/shell-quote/cases.json`.
 */
import type { HostInfo } from '../host'

/** Wie eine Shell einen Pfad in Anführungszeichen liest. */
export type QuoteStyle = 'powershell' | 'cmd' | 'posix' | 'fish'

/**
 * Zeichen, die im Terminal etwas abschicken oder auslösen könnten (Steuerzeichen
 * samt Zeilenumbruch und Escape, Zeilen- und Absatztrenner), und solche, die die
 * Schreibrichtung drehen und so etwas anderes zeigen, als dasteht.
 */
export const UNSAFE_IN_TERMINAL = /[\p{Cc}\p{Zl}\p{Zp}‪-‮⁦-⁩]/u

/** Der Name ohne Ordner und ohne `.exe`, klein: `pwsh`, `cmd`, `zsh`. */
function bareName(shell: string): string {
  return (shell.split(/[\\/]/).at(-1) ?? '').replace(/\.exe$/i, '').toLowerCase()
}

/**
 * Die Schreibweise der Shell mit diesem Namen (wie in der Kopfzeile). Eine
 * unbekannte schreibt unter Windows wie PowerShell (die App startet dort nur
 * `pwsh` oder `powershell`), sonst wie POSIX.
 */
export function quoteStyleOf(shell: string | undefined, system: HostInfo['id']): QuoteStyle {
  const name = shell === undefined ? '' : bareName(shell)
  if (name === 'pwsh' || name === 'powershell') return 'powershell'
  if (name === 'cmd') return 'cmd'
  if (name === 'fish') return 'fish'
  if (/^(z|ba|k|mk|da|a|ya)?sh$/.test(name)) return 'posix'
  return system === 'win32' ? 'powershell' : 'posix'
}

/**
 * `"…"`: In PowerShell lösen `$` und ein Backtick etwas aus, `"` und die
 * typografischen Anführungszeichen „ “ ” enden die Zeichenkette; ein Backtick schützt
 * jedes davon. In `cmd` gibt es in Anführungszeichen keinen Schutz für `%`: Es
 * steht außerhalb als `^%`. Ein `\` am Ende und vor `%` (dort endet die
 * Zeichenkette) verdoppelt, sonst liest ein Programm `\"` als Anführungszeichen.
 * `'…'`: POSIX kennt darin keinen Schutz, ein `'` wird `'\''`; fish liest darin
 * `\'` und `\\`.
 */
export function quotePath(style: QuoteStyle, path: string): string {
  if (style === 'powershell') return `"${path.replace(/[`$"“”„]/g, (char) => `\`${char}`)}"`
  if (style === 'cmd') return `"${path.replace(/\\+(?=%|$)/g, (run) => run + run).replaceAll('%', '"^%"')}"`
  if (style === 'fish') return `'${path.replace(/[\\']/g, (char) => `\\${char}`)}'`
  return `'${path.replaceAll("'", "'\\''")}'`
}

/**
 * Die Pfade für die Eingabe, durch Leerzeichen getrennt, dahinter ein
 * Leerzeichen, das trennt, was folgt. Leere Pfade und solche mit Zeichen aus
 * `UNSAFE_IN_TERMINAL` fallen weg. `undefined`: Es bleibt keiner.
 */
export function pathsForShell(style: QuoteStyle, paths: readonly string[]): string | undefined {
  const quoted = paths
    .filter((path) => path !== '' && !UNSAFE_IN_TERMINAL.test(path))
    .map((path) => quotePath(style, path))
  return quoted.length ? `${quoted.join(' ')} ` : undefined
}
