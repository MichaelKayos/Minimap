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
import { claudeEnvironment, findClaudeLaunch, type ClaudeLaunch } from './win32-launch'

function findLaunch(): ClaudeLaunch | undefined {
  return findClaudeLaunch(process.env['PATH'] ?? '', homedir())
}

/** `claude` ist gar nicht gestartet (etwa die Datei fehlt). Nur dann darf ein Aufruf wiederholt werden. */
export class ClaudeNotStarted extends Error {
  override name = 'ClaudeNotStarted'
}

/** Ein Worker, der nicht startet, meist bei vollem Speicher (Nachlauf 02): lesbar statt nur „EINVAL“. */
export function readableWorkerFailure(error: unknown): unknown {
  const code = (error as { code?: unknown } | undefined)?.code
  if (code !== 'EINVAL' && code !== 'ENOMEM') return error
  return new Error(messages().failures.platform.workerNoMemory(code), { cause: error })
}

function runInWorker(file: string, args: readonly string[], cwd?: string, command?: string): Promise<ShellResult> {
  const timing = command ? timingSink() : undefined
  const text = messages().failures.platform
  return new Promise((resolve, reject) => {
    // CreateProcess kann unter Windows schon vor der Rückgabe von spawn blockieren.
    let worker: Worker
    try {
      worker = new Worker(commandWorker, {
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
    } catch (error) {
      reject(readableWorkerFailure(error))
      return
    }
    worker.once('message', (message: WindowsCommandResult) => {
      if (timing) message.timings.forEach(timing)
      if ('error' in message) reject(message.notStarted ? new ClaudeNotStarted(message.error) : new Error(message.error))
      else resolve(message.result)
    })
    worker.once('error', (error) => reject(readableWorkerFailure(error)))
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
        // Nur wenn `claude` gar nicht lief und das Gemerkte fehlt (deinstalliert,
        // aktualisiert): einmal neu suchen. Lief es schon, etwa bis zur Zeitüberschreitung,
        // könnte ein zweiter Aufruf `claude --bg` doppelt starten (Nachlauf 02).
        if (!(error instanceof ClaudeNotStarted) || deps.exists(used.file)) throw error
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
