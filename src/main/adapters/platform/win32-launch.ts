/**
 * Wo `claude` unter Windows liegt und wie es ohne Shell startet (ADR 0007):
 * `claude.exe` direkt; `claude.cmd`, wie es npm anlegt, über das Ziel darin
 * (`cli.js` mit Node oder eine `.exe`). `cmd.exe` könnte Argumente mit
 * Zeilenumbruch nicht weitergeben und würde `%`, `^` und `&` in Nachrichten auswerten.
 * Dazu die Umgebung, mit der `claude` startet.
 *
 * Ohne Abhängigkeiten außer `node:*` und ohne Syntax, die Node nicht einfach
 * weglassen kann: Die Mess-Skripte unter `scripts/` laden diese Datei direkt.
 */
import { readFileSync, statSync } from 'node:fs'
import { delimiter, dirname, isAbsolute, join } from 'node:path'

export interface ClaudeLaunch {
  /** Was im PATH gefunden wurde, für die Prüfung beim Start. */
  found: string
  /** Was tatsächlich gestartet wird. */
  file: string
  /** Kommen vor die Argumente für `claude`, etwa das Skript für Node. */
  prefixArgs: string[]
}

function isFile(file: string): boolean {
  try {
    return statSync(file, { throwIfNoEntry: false })?.isFile() ?? false
  } catch {
    // Ein nicht zugänglicher Eintrag soll die weitere Suche nicht blockieren.
    return false
  }
}

/** Die Ordner aus dem PATH, ohne relative: Der Arbeitsordner kann zu einem fremden Projekt gehören. */
function searchFolders(pathValue: string, home: string): string[] {
  return [...pathValue.split(delimiter), join(home, '.local', 'bin')]
    .map((entry) => entry.trim().replace(/^"(.*)"$/, '$1'))
    .filter((entry) => entry && isAbsolute(entry))
}

/** Das Ziel, das eine `claude.cmd` mit `%*` aufruft, relativ zu ihrem Ordner. */
function shimTarget(cmdFile: string): string | undefined {
  let text: string
  try {
    text = readFileSync(cmdFile, 'utf8')
  } catch {
    return undefined
  }
  const targets = [...text.matchAll(/"%~?dp0%?\\([^"%]+)"\s*%\*/g)].map((match) => match[1]!)
  const target = targets.at(-1)
  // Die Batch-Datei trennt mit `\`. Einzeln zusammengesetzt stimmt der Pfad auch dort,
  // wo `\` kein Trenner ist: Die Unit-Tests laufen in CI auch unter macOS.
  return target ? join(dirname(cmdFile), ...target.split('\\')) : undefined
}

function launchOfShim(cmdFile: string, folders: string[]): ClaudeLaunch | undefined {
  const target = shimTarget(cmdFile)
  if (!target || !isFile(target)) return undefined
  if (/\.exe$/i.test(target)) return { found: cmdFile, file: target, prefixArgs: [] }
  if (!/\.[cm]?js$/i.test(target)) return undefined
  // Wie die Batch-Datei selbst: erst das node.exe daneben, sonst das aus dem PATH.
  const node = [dirname(cmdFile), ...folders].map((folder) => join(folder, 'node.exe')).find(isFile)
  return node ? { found: cmdFile, file: node, prefixArgs: [target] } : undefined
}

export function findClaudeLaunch(pathValue: string, home: string): ClaudeLaunch | undefined {
  const folders = searchFolders(pathValue, home)
  for (const folder of folders) {
    const exe = join(folder, 'claude.exe')
    if (isFile(exe)) return { found: exe, file: exe, prefixArgs: [] }
    const cmd = join(folder, 'claude.cmd')
    if (isFile(cmd)) {
      const launch = launchOfShim(cmd, folders)
      if (launch) return launch
    }
  }
  return undefined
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
 * (claude-code #98832). `CLAUDECODE` und `CLAUDE_CODE_ENTRYPOINT` beschreiben
 * eine umgebende Session von Claude Code, nicht Minimap. `FORCE_HYPERLINK`:
 * xterm.js kann OSC 8, die Oberfläche öffnet Links selbst.
 */
export function claudeEnvironment(base: NodeJS.ProcessEnv = process.env): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = {}
  // Das `GIT_ASKPASS` von VS Code fragt über dessen Fenster nach Zugangsdaten
  // und scheitert ohne es (B11). Ein eigenes bleibt.
  const fromVsCodeGit = Object.keys(base).some((name) => name.toUpperCase().startsWith('VSCODE_GIT_'))
  for (const [name, value] of Object.entries(base)) {
    const upper = name.toUpperCase()
    if (REPLACED_FOR_CLAUDE.has(upper) || upper.startsWith('VSCODE_')) continue
    if (upper === 'GIT_ASKPASS' && fromVsCodeGit) continue
    env[name] = value
  }
  return { ...env, TERM: 'xterm-256color', COLORTERM: 'truecolor', FORCE_HYPERLINK: '1' }
}

const REPLACED_FOR_CLAUDE = new Set([
  'NO_COLOR', 'FORCE_COLOR', 'TERM', 'COLORTERM', 'FORCE_HYPERLINK',
  'TERM_PROGRAM', 'TERM_PROGRAM_VERSION', 'WT_SESSION', 'WT_PROFILE_ID', 'MSYSTEM', 'CONEMUANSI', 'ANSICON',
  'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT',
  // Kennung der Terminals von JetBrains.
  'TERMINAL_EMULATOR'
])
