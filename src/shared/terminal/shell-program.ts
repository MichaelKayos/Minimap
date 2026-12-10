/**
 * Läuft in einer Shell gerade ein Programm (terminal/49, Plan
 * `.scratch/terminal/specs/shell.md`, Entscheidung 8 und 9)? Das steuert nur die
 * Rückfragen beim Schließen und Beenden und wird nicht angezeigt. Wie
 * `confirmOnKill` in VS Code zählt ein Kindprozess der Shell, außer einer
 * interaktiven Shell in der Shell (was in ihr läuft, zählt) und Helfern der
 * Eingabezeile. Eine Shell mit Skript oder `-c` zählt. Was sich nicht
 * feststellen lässt, gilt als laufend: lieber einmal zu viel fragen.
 */

/**
 * `command`: was läuft, etwa „npm run dev“, wenn es bekannt ist; für die
 * Rückfrage („„npm run dev“ läuft noch. Schließen?“, terminal/43). Fehlt es,
 * fragt die Rückfrage ohne Namen.
 */
export type ShellProgram = { running: false } | { running: true; command?: string }

/** Ein Prozess unter der Shell, wie die PTY ihn nennt (`PtyProcess` im Port). */
interface ProcessBelow {
  /** Die Befehlszeile, sonst der Name der Datei; leer, wenn beides fehlt. */
  readonly command: string
}

/** So lang wird ein Befehl höchstens; den Rest kürzt die Oberfläche. */
export const PROGRAM_COMMAND_MAX = 200

/** Eine interaktive Shell in der Shell zählt nicht selbst, nur was in ihr läuft. */
const SHELLS = new Set([
  'sh',
  'bash',
  'zsh',
  'fish',
  'dash',
  'ksh',
  'mksh',
  'tcsh',
  'csh',
  'nu',
  'pwsh',
  'powershell',
  'cmd'
])

/** Helfer der Eingabezeile, die dauernd unter der Shell laufen (powerlevel10k, starship, oh-my-posh). */
const PROMPT_HELPERS = ['starship', 'oh-my-posh', 'gitstatusd']

/** Das erste Wort des Befehls; in Anführungszeichen, wenn es Leerzeichen enthält (Windows). */
function executable(command: string): { file: string; rest: string } {
  const trimmed = command.trim()
  const quoted = /^"([^"]*)"\s*(.*)$/.exec(trimmed)
  if (quoted) return { file: quoted[1]!, rest: quoted[2]! }
  const space = trimmed.search(/\s/)
  return space < 0 ? { file: trimmed, rest: '' } : { file: trimmed.slice(0, space), rest: trimmed.slice(space).trim() }
}

/** Der Name des Programms: ohne Ordner, ohne `-` der Login-Shell, ohne `.exe`. */
function nameOf(file: string): string {
  const base = file.split(/[\\/]/).at(-1) ?? ''
  return base
    .replace(/^-/, '')
    .replace(/\.exe$/i, '')
    .toLowerCase()
}

/** Ein Schalter wie `-l`, `--login`, `-NoLogo` oder `/d` (cmd), kein Skript und kein Befehl. */
const isSwitch = (word: string): boolean => /^-/.test(word) || /^\/[a-z?]$/i.test(word)

/** Nur Schalter: eine Shell zum Tippen. Mit Skript, `-c` oder `/c` und Befehl führt sie etwas aus. */
const interactive = (rest: string): boolean => rest.split(/\s+/).every((word) => !word || isSwitch(word))

function counts(name: string, rest: string): boolean {
  if (SHELLS.has(name)) return !interactive(rest)
  return !PROMPT_HELPERS.some((helper) => name === helper || name.startsWith(`${helper}-`))
}

/** Der Befehl, wie die Rückfrage ihn nennt: das Programm ohne Ordner, dann seine Argumente. */
function shown(file: string, rest: string): string {
  const base = file.split(/[\\/]/).at(-1) ?? file
  return (rest ? `${base} ${rest}` : base).slice(0, PROGRAM_COMMAND_MAX)
}

/**
 * Die Antwort aus den Prozessen unter der Shell, flachste bzw. älteste zuerst.
 * `undefined`: nicht feststellbar, gilt als laufend. Der Befehl ist der des
 * ersten Prozesses, der zählt.
 */
export function shellProgram(processes: readonly ProcessBelow[] | undefined): ShellProgram {
  if (!processes) return { running: true }
  let nameless = false
  for (const { command } of processes) {
    const { file, rest } = executable(command)
    const name = nameOf(file)
    // Ein Prozess ohne Namen zählt, nur nennen lässt er sich nicht.
    if (!name) nameless = true
    else if (counts(name, rest)) return { running: true, command: shown(file, rest) }
  }
  return nameless ? { running: true } : { running: false }
}
