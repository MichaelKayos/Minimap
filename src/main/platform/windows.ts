import { spawn } from 'node:child_process'
import { statSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, isAbsolute, join } from 'node:path'
import type { Platform, ShellResult } from './index'

const CLAUDE_TIMEOUT_MS = 30_000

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

function run(file: string, args: readonly string[], cwd?: string): Promise<ShellResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', (data) => (stdout += data))
    child.stderr.setEncoding('utf8').on('data', (data) => (stderr += data))

    const timeout = setTimeout(() => {
      child.kill()
      child.stdout.destroy()
      child.stderr.destroy()
      reject(new Error('Zeitlimit für Claude Code überschritten.'))
    }, CLAUDE_TIMEOUT_MS)

    child.on('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    child.on('close', (exitCode) => {
      clearTimeout(timeout)
      if (exitCode === null) reject(new Error('Claude Code wurde vorzeitig beendet.'))
      else resolve({ stdout, stderr, exitCode })
    })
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
      env: { ...process.env, COLORTERM: 'truecolor' },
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
