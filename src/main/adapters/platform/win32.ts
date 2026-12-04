import { messages } from '../../../shared/i18n/current'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import { timingSink } from '../../../shared/timing'
import commandWorker from './win32-command?modulePath'
import type { WindowsCommand, WindowsCommandResult } from './win32-command'
import type { ShellResult } from '../../ports/claude-cli'
import type { HostPlatform } from '../../ports/host-platform'
import { existsSync } from 'node:fs'
import { findClaudeLaunch, type ClaudeLaunch } from './win32-launch'

function findLaunch(): ClaudeLaunch | undefined {
  return findClaudeLaunch(process.env['PATH'] ?? '', homedir())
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

function runInWorker(file: string, args: readonly string[], cwd?: string, command?: string): Promise<ShellResult> {
  const timing = command ? timingSink() : undefined
  const text = messages().failures.platform
  return new Promise((resolve, reject) => {
    // CreateProcess kann unter Windows schon vor der Rückgabe von spawn blockieren.
    const worker = new Worker(commandWorker, {
      workerData: {
        kind: 'minimap.windows-command',
        file,
        args,
        cwd,
        env: claudeEnvironment(),
        timing: timing ? command : undefined,
        texts: { timeout: text.claudeTimeout, ended: text.claudeEnded }
      } satisfies WindowsCommand
    })
    worker.once('message', (message: WindowsCommandResult) => {
      if (timing) message.timings.forEach(timing)
      if ('error' in message) reject(new Error(message.error))
      else resolve(message.result)
    })
    worker.once('error', reject)
    worker.once('exit', (code) => reject(new Error(text.workerEnded(code))))
  })
}

export interface WindowsLaunchDependencies {
  find(): ClaudeLaunch | undefined
  exists(file: string): boolean
  run(file: string, args: readonly string[], cwd?: string, command?: string): Promise<ShellResult>
}

/**
 * Die Plattform Windows. Wo `claude` liegt, sucht sie wie macOS einmal und
 * merkt es sich (A7): Die Suche prüft je Ordner im PATH mehrere Dateien, und
 * `claude agents` läuft alle zwei Sekunden. Neu gesucht wird mit `findClaude`
 * (Start der App, „Erneut prüfen“) und wenn das Gemerkte nicht mehr da ist.
 */
export function createWindowsPlatform(
  deps: WindowsLaunchDependencies = { find: findLaunch, exists: existsSync, run: runInWorker }
): HostPlatform {
  let known: ClaudeLaunch | undefined

  function findAfresh(): ClaudeLaunch | undefined {
    known = deps.find()
    return known
  }

  function launch(): ClaudeLaunch {
    const found = known ?? findAfresh()
    if (!found) throw new Error(messages().failures.platform.claudeExeMissing)
    return found
  }

  /** Das Gemerkte, solange die Datei noch da ist; sonst neu gesucht. */
  function checkedLaunch(): ClaudeLaunch {
    if (known && !deps.exists(known.file)) known = undefined
    return launch()
  }

  return {
    id: 'win32',
    async findClaude() {
      const found = findAfresh()
      return { stdout: found?.found ?? '', stderr: '', exitCode: found ? 0 : 1 }
    },
    async runClaude(args, { cwd, timing } = {}) {
      const used = launch()
      try {
        return await deps.run(used.file, [...used.prefixArgs, ...args], cwd, timing)
      } catch (error) {
        // Nur wenn das Gemerkte fehlt (deinstalliert, aktualisiert): einmal neu suchen.
        if (deps.exists(used.file)) throw error
        if (known === used) known = undefined
        const again = launch()
        return deps.run(again.file, [...again.prefixArgs, ...args], cwd, timing)
      }
    },
    claudeTerminal(args) {
      // Selten: Hier lohnt die Prüfung vorab, ein Terminal kann nicht wiederholen.
      const { file, prefixArgs } = checkedLaunch()
      return {
        file,
        args: [...prefixArgs, ...args],
        env: claudeEnvironment(),
        // Ohne Shell beginnt die Ausgabe direkt bei Claude Code.
        outputFilter: (forward) => ({ receive: forward, release() {} })
      }
    },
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
    claudeInstallCommand: 'irm https://claude.ai/install.ps1 | iex'
  }
}

export const windowsPlatform: HostPlatform = createWindowsPlatform()
