/**
 * Plattform macOS: Die Login-Shell (zsh) des Nutzers sagt einmal, wo Claude Code
 * liegt und welche Variablen gelten (ADR 0007). Die Arbeit tut `unix.ts`.
 */
import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { absolutePath } from '../../../shared/brands'
import type { HostPlatform } from '../../ports/host-platform'
import { RESOLVE_SCRIPT } from './darwin-runtime'
import type { ShellHost } from './shell-launch'
import { createUnixPlatform, type DirectRun, type LoginShell, type UnixFlavor } from './unix'

export type { DirectRun, LoginShell } from './unix'

/**
 * `/usr/bin/git` ist unter macOS nur ein Platzhalter: Ohne Command Line Tools
 * öffnet jeder Aufruf den Dialog zur Installation. `xcode-select -p` fragt nicht.
 */
function commandLineToolsReady(file: string): Promise<boolean> {
  if (file !== '/usr/bin/git') return Promise.resolve(true)
  return new Promise((resolve) => {
    execFile('/usr/bin/xcode-select', ['-p'], { timeout: 5_000 }, (error) => resolve(!error))
  })
}

const MAC_FLAVOR: UnixFlavor = {
  id: 'darwin',
  shell: 'zsh',
  resolveScript: RESOLVE_SCRIPT,
  fallbackLocale: 'UTF-8',
  managedSettingsDir: '/Library/Application Support/ClaudeCode',
  desktopSessionsDirs: () => [join(homedir(), 'Library', 'Application Support', 'Claude', 'claude-code-sessions')],
  defaultProfileDirs() {
    const userData = join(homedir(), 'Library', 'Application Support', 'Minimap')
    return { userData: absolutePath(userData), sandboxes: absolutePath(join(userData, 'Sandboxes')) }
  },
  gitUsable: commandLineToolsReady
}

export function createMacPlatform(shell?: LoginShell, direct?: DirectRun, shellHost?: ShellHost): HostPlatform {
  return createUnixPlatform(MAC_FLAVOR, shell, direct, shellHost)
}

export const macPlatform: HostPlatform = createMacPlatform()
