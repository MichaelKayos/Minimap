import { statSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, isAbsolute, join } from 'node:path'
import { Worker } from 'node:worker_threads'
import { timingSink } from '../performance'
import commandWorker from './windows-command?modulePath'
import type { WindowsCommand, WindowsCommandResult } from './windows-command'
import type { Platform, ShellResult } from './index'

function findExecutable(): string | undefined {
  const pathEntries = (process.env['PATH'] ?? '').split(delimiter)
  pathEntries.push(join(homedir(), '.local', 'bin'))
  for (const entry of pathEntries) {
    const directory = entry.trim().replace(/^"(.*)"$/, '$1')
    // Der Arbeitsordner kann zu einem fremden Projekt gehören.
    if (!isAbsolute(directory)) continue
    const file = join(directory, 'claude.exe')
    try {
      if (statSync(file, { throwIfNoEntry: false })?.isFile()) return file
    } catch {
      // Ein nicht zugänglicher PATH-Eintrag soll die weitere Suche nicht blockieren.
    }
  }
  return undefined
}

function executable(): string {
  const file = findExecutable()
  if (!file) throw new Error('claude.exe wurde weder im PATH noch im Benutzerordner gefunden.')
  return file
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
  for (const [name, value] of Object.entries(base)) {
    const upper = name.toUpperCase()
    if (!REPLACED_FOR_CLAUDE.has(upper) && !upper.startsWith('VSCODE_')) env[name] = value
  }
  return { ...env, TERM: 'xterm-256color', COLORTERM: 'truecolor', FORCE_HYPERLINK: '1' }
}

const REPLACED_FOR_CLAUDE = new Set([
  'NO_COLOR', 'FORCE_COLOR', 'TERM', 'COLORTERM', 'FORCE_HYPERLINK',
  'TERM_PROGRAM', 'TERM_PROGRAM_VERSION', 'WT_SESSION', 'WT_PROFILE_ID', 'MSYSTEM', 'CONEMUANSI', 'ANSICON',
  'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT'
])

function run(file: string, args: readonly string[], cwd?: string): Promise<ShellResult> {
  const command = args[0] === '--bg' ? 'bg' : args[0]
  const timing = command === 'bg' || command === 'agents' || command === 'stop' ? timingSink() : undefined
  return new Promise((resolve, reject) => {
    // CreateProcess kann unter Windows schon vor der Rückgabe von spawn blockieren.
    const worker = new Worker(commandWorker, {
      workerData: {
        kind: 'minimap.windows-command', file, args, cwd, env: claudeEnvironment(), timing: timing ? command : undefined
      } satisfies WindowsCommand
    })
    worker.once('message', (message: WindowsCommandResult) => {
      if (timing) message.timings.forEach(timing)
      if ('error' in message) reject(new Error(message.error))
      else resolve(message.result)
    })
    worker.once('error', reject)
    worker.once('exit', (code) => reject(new Error(`CLI-Arbeits-Thread wurde beendet (Code ${code}).`)))
  })
}

export const windowsPlatform: Platform = {
  id: 'win32',
  async findClaude() {
    const file = findExecutable()
    return { stdout: file ?? '', stderr: '', exitCode: file ? 0 : 1 }
  },
  async runClaude(args, { cwd } = {}) {
    return run(executable(), args, cwd)
  },
  claudeTerminal(args) {
    return {
      file: executable(),
      args: [...args],
      env: claudeEnvironment(),
      // Ohne Shell beginnt die Ausgabe direkt bei Claude Code.
      outputFilter: (forward) => ({ receive: forward, release() {} })
    }
  },
  claudeInFolderCommand: (folder) =>
    `Set-Location -LiteralPath '${folder.replaceAll("'", "''")}'; if ($?) { claude }`,
  readsLocalSettingsAtRepositoryRoot: false,
  canSignalTerminalProcess: false,
  async shellVariables<Name extends string>(names: readonly Name[]) {
    const found: Partial<Record<Name, string>> = {}
    for (const name of names) {
      const value = process.env[name]
      if (value) found[name] = value
    }
    return found
  },
  managedSettingsDir: () =>
    join(process.env['ProgramW6432'] || process.env['ProgramFiles'] || 'C:\\Program Files', 'ClaudeCode'),
  claudeDir: () => process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude'),
  desktopSessionsDirs() {
    const roaming = process.env['APPDATA'] || join(homedir(), 'AppData', 'Roaming')
    const local = process.env['LOCALAPPDATA'] || join(homedir(), 'AppData', 'Local')
    const packaged = join(local, 'Packages', 'Claude_pzs8sxrjxfjjc', 'LocalCache', 'Roaming')
    return [roaming, packaged].map((root) => join(root, 'Claude', 'claude-code-sessions'))
  },
  showInFolderLabel: 'Im Datei-Explorer zeigen',
  claudeInstallCommand: 'irm https://claude.ai/install.ps1 | iex',
  shortcutModifier: 'ctrlKey',
  menuShortcut: (key) => `Ctrl+${key}`
}
