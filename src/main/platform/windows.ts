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
 */
export function claudeEnvironment(base: NodeJS.ProcessEnv = process.env): Record<string, string | undefined> {
  return { ...base, TERM: 'xterm-256color', COLORTERM: 'truecolor' }
}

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
