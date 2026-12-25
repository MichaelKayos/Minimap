/**
 * Wo `claude` unter Windows liegt und wie es ohne Shell startet (ADR 0007):
 * `claude.exe` direkt; `claude.cmd`, wie es npm anlegt, über das Ziel darin
 * (`cli.js` mit Node oder eine `.exe`). `cmd.exe` könnte Argumente mit
 * Zeilenumbruch nicht weitergeben und würde `%`, `^` und `&` in Nachrichten auswerten.
 * Dazu die Umgebung, mit der `claude` startet.
 *
 * Ohne Abhängigkeiten außer `node:*` und der Liste fremder Kennungen, und ohne Syntax, die Node nicht einfach
 * weglassen kann: Die Mess-Skripte unter `scripts/` laden diese Datei direkt.
 */
import { lstatSync, readFileSync, statSync } from 'node:fs'
import { delimiter, sep } from 'node:path'
// Mit Endung: Node lädt diese Datei für die Mess-Skripte ohne Bundler.
import { FOREIGN_SESSION } from '../../../shared/cli-calls/foreign-session.ts'

export interface ClaudeLaunch {
  /** Was im PATH gefunden wurde, für die Prüfung beim Start. */
  found: string
  /** Was tatsächlich gestartet wird. */
  file: string
  /** Kommen vor die Argumente für `claude`, etwa das Skript für Node. */
  prefixArgs: string[]
}

/** Was die Auswahl vom Dateisystem braucht; in der Tabelle `win32-launch.json` aus Daten beantwortet. */
interface LaunchLookup {
  isFile(path: string): boolean
  /** Inhalt einer Batch-Datei; `undefined`, wenn sie sich nicht lesen lässt. */
  readText(path: string): string | undefined
}

/**
 * Die reinen Regeln unten kennen keine Pfadfunktionen des laufenden Systems:
 * Windows-Pfade sind Text mit `\` und `;`. Nur `findClaudeLaunch` reicht die des
 * Systems durch, damit die Dateisystem-Tests auch unter Linux und macOS laufen.
 */
const WINDOWS_SEPARATOR = '\\'
const WINDOWS_DELIMITER = ';'

/** Absolut wie unter Windows: mit Laufwerk oder UNC-Präfix, oder mit `\` oder `/` am Anfang (`C:x` ist es nicht). */
const ABSOLUTE = /^([A-Za-z]:)?[\\/]/

function joinPath(folder: string, name: string, separator: string): string {
  return folder.replace(/[\\/]+$/, '') + separator + name
}

/** Das Ziel, das eine `claude.cmd` mit `%*` aufruft, relativ zu ihrem Ordner und mit `\`; der letzte Aufruf gilt. */
export function shimTargetOf(text: string): string | undefined {
  return [...text.matchAll(/"%~?dp0%?\\([^"%]+)"\s*%\*/g)].map((match) => match[1]!).at(-1)
}

/** Die Ordner aus dem PATH, ohne relative: Der Arbeitsordner kann zu einem fremden Projekt gehören. */
export function searchFoldersOf(
  pathValue: string,
  home: string,
  delimiter = WINDOWS_DELIMITER,
  separator = WINDOWS_SEPARATOR
): string[] {
  // Ohne Benutzerordner ergäbe der Rest einen Pfad von der Wurzel aus statt eines relativen.
  const local = home ? [joinPath(joinPath(home, '.local', separator), 'bin', separator)] : []
  return [...pathValue.split(delimiter), ...local]
    .map((entry) => entry.trim().replace(/^"(.*)"$/, '$1'))
    .filter((entry) => entry && ABSOLUTE.test(entry))
}

function launchOfShim(
  folder: string,
  folders: string[],
  lookup: LaunchLookup,
  separator: string,
  cmdFile = joinPath(folder, 'claude.cmd', separator)
): ClaudeLaunch | undefined {
  const text = lookup.readText(cmdFile)
  const relative = text === undefined ? undefined : shimTargetOf(text)
  if (!relative) return undefined
  // Die Batch-Datei trennt mit `\`; mit dem Trenner des Systems zusammengesetzt stimmt der Pfad auch dort,
  // wo `\` keiner ist.
  const target = relative.split('\\').reduce((path, part) => joinPath(path, part, separator), folder)
  if (!lookup.isFile(target)) return undefined
  if (/\.exe$/i.test(target)) return { found: cmdFile, file: target, prefixArgs: [] }
  if (!/\.[cm]?js$/i.test(target)) return undefined
  // Wie die Batch-Datei selbst: erst das node.exe daneben, sonst das aus dem PATH.
  const node = [folder, ...folders]
    .map((dir) => joinPath(dir, 'node.exe', separator))
    .find((file) => lookup.isFile(file))
  return node ? { found: cmdFile, file: node, prefixArgs: [target] } : undefined
}

/** Die erste Möglichkeit je Ordner in der Reihenfolge des PATH: `claude.exe` vor `claude.cmd`, ein kaputter Shim wird übersprungen. */
export function chooseLaunch(
  folders: string[],
  lookup: LaunchLookup,
  separator = WINDOWS_SEPARATOR
): ClaudeLaunch | undefined {
  for (const folder of folders) {
    const exe = joinPath(folder, 'claude.exe', separator)
    if (lookup.isFile(exe)) return { found: exe, file: exe, prefixArgs: [] }
    if (lookup.isFile(joinPath(folder, 'claude.cmd', separator))) {
      const launch = launchOfShim(folder, folders, lookup, separator)
      if (launch) return launch
    }
  }
  return undefined
}

const fileSystem: LaunchLookup = {
  isFile(file) {
    try {
      return statSync(file, { throwIfNoEntry: false })?.isFile() ?? false
    } catch {
      // Ein nicht zugänglicher Eintrag soll die weitere Suche nicht blockieren.
      return false
    }
  },
  readText(file) {
    try {
      return readFileSync(file, 'utf8')
    } catch {
      return undefined
    }
  }
}

export function findClaudeLaunch(pathValue: string, home: string): ClaudeLaunch | undefined {
  return chooseLaunch(searchFoldersOf(pathValue, home, delimiter, sep), fileSystem, sep)
}

/** Jeder Name, unter dem Windows oder eine Shell `claude` fände, auch wenn Minimap ihn nicht starten kann. */
const CLAUDE_NAMES = ['claude', 'claude.exe', 'claude.cmd', 'claude.bat', 'claude.com', 'claude.ps1']

/**
 * Ob `claude` sicher fehlt: In keinem Ordner der Suche liegt etwas mit seinem Namen. Strenger als `findClaudeLaunch`:
 * Eine kaputte `claude.cmd` ist da, und ein Ordner, der sich nicht einsehen lässt, lässt es offen.
 */
export function claudeAbsent(pathValue: string, home: string, look: (file: string) => unknown = lstatSync): boolean {
  const folders = searchFoldersOf(pathValue, home, delimiter, sep)
  const absent = (file: string): boolean => {
    try {
      look(file)
      return false
    } catch (error) {
      const code = (error as { code?: unknown } | undefined)?.code
      return code === 'ENOENT' || code === 'ENOTDIR'
    }
  }
  return (
    folders.length > 0 && folders.every((folder) => CLAUDE_NAMES.every((name) => absent(joinPath(folder, name, sep))))
  )
}

/**
 * Wie ein gewählter Pfad startet (cli-aufrufe/07): eine `.exe` direkt, eine Batch-Datei über ihr Ziel wie bei der
 * Suche; Node dafür neben ihr oder im PATH. Anderes startet die App nicht. Gilt für `claude.cmd` wie für `agy.cmd`
 * (Q30): nie über `cmd.exe`.
 */
export function chosenProgramLaunch(
  file: string,
  pathValue: string,
  lookup: LaunchLookup = fileSystem,
  separator = sep
): ClaudeLaunch | undefined {
  if (!lookup.isFile(file)) return undefined
  if (/\.exe$/i.test(file)) return { found: file, file, prefixArgs: [] }
  if (!/\.cmd$/i.test(file)) return undefined
  const folder = file.slice(0, Math.max(file.lastIndexOf('\\'), file.lastIndexOf('/')))
  return launchOfShim(folder, searchFoldersOf(pathValue, '', delimiter, separator), lookup, separator, file)
}

/**
 * Die eine Umgebung für jeden Aufruf von `claude`, im Terminal wie über Pipes.
 * Unter macOS setzt node-pty `TERM` aus dem Namen des Terminals, unter Windows
 * nicht. Eine aus dem Explorer gestartete App hat kein `TERM`, und ein fremdes
 * wie `dumb` passt nicht zu xterm.js.
 *
 * `NO_COLOR` und `FORCE_COLOR` fallen weg: Mit `NO_COLOR` zeichnet `claude attach`
 * die Session ohne Farben (Ticket 01, Maschine 2). Shells von Claude Code setzen
 * es, eine von dort gestartete App erbt es. Windows unterscheidet bei Namen von
 * Variablen keine Groß- und Kleinschreibung, darum der Vergleich ohne sie; das
 * gilt auch für ein vorhandenes `Term`, das sonst neben `TERM` stünde.
 *
 * Die Kennung des Terminals, aus dem Minimap gestartet wurde (`TERM_PROGRAM`,
 * `WT_SESSION`, `VSCODE_*` und andere), fällt ebenso weg: Claude Code schaltet
 * danach Tastatur, Fortschritt und Links, Minimap ist aber das Terminal. Ein
 * unbekanntes `TERM_PROGRAM` kostete in einem Bericht 3 s beim Start
 * (claude-code #98832). Die Namen aus `FOREIGN_SESSION` beschreiben eine
 * umgebende Session von Claude Code, nicht Minimap. `FORCE_HYPERLINK`:
 * xterm.js kann OSC 8, die Oberfläche öffnet Links selbst.
 */
export function claudeEnvironment(base: NodeJS.ProcessEnv = process.env): Record<string, string | undefined> {
  const env = withoutForeignTerminal(base, (upper) => ONLY_FOR_CLAUDE.has(upper))
  return { ...env, TERM: 'xterm-256color', COLORTERM: 'truecolor', FORCE_HYPERLINK: '1' }
}

/**
 * Die Umgebung ohne die Kennung eines fremden Terminals, ohne `VSCODE_*`, ohne
 * das `GIT_ASKPASS` von VS Code und ohne alles, worauf `drop` (mit dem Namen in
 * Großbuchstaben) zutrifft. Für `claude` wie für die Shell (terminal/42).
 */
export function withoutForeignTerminal(
  base: NodeJS.ProcessEnv,
  drop: (upper: string) => boolean
): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = {}
  // Das `GIT_ASKPASS` von VS Code fragt über dessen Fenster nach Zugangsdaten
  // und scheitert ohne es (B11). Ein eigenes bleibt.
  const fromVsCodeGit = Object.keys(base).some((name) => name.toUpperCase().startsWith('VSCODE_GIT_'))
  for (const [name, value] of Object.entries(base)) {
    const upper = name.toUpperCase()
    if (FOREIGN_TERMINAL.has(upper) || upper.startsWith('VSCODE_') || drop(upper)) continue
    if (upper === 'GIT_ASKPASS' && fromVsCodeGit) continue
    env[name] = value
  }
  return env
}

/** Was Minimap als Terminal selbst setzt oder was ein fremdes Terminal und Claude Code beschreibt. */
const FOREIGN_TERMINAL = new Set([
  'TERM',
  'COLORTERM',
  'TERM_PROGRAM',
  'TERM_PROGRAM_VERSION',
  'WT_SESSION',
  'WT_PROFILE_ID',
  'MSYSTEM',
  'CONEMUANSI',
  'ANSICON',
  ...FOREIGN_SESSION,
  // Kennung der Terminals von JetBrains.
  'TERMINAL_EMULATOR'
])

/** Nur für `claude`: Farben erzwingt bzw. verbietet niemand, Links setzt die App selbst. */
const ONLY_FOR_CLAUDE = new Set(['NO_COLOR', 'FORCE_COLOR', 'FORCE_HYPERLINK'])
