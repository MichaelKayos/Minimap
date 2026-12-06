/**
 * Plattform macOS: Die Login-Shell (zsh) des Nutzers sagt einmal, wo Claude Code
 * liegt und welche Variablen gelten (ADR 0007). Die Arbeit tut `unix.ts`.
 */
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { HostPlatform } from '../../ports/host-platform'
import { RESOLVE_SCRIPT } from './darwin-runtime'
import { createUnixPlatform, type DirectRun, type LoginShell, type UnixFlavor } from './unix'

export type { DirectRun, LoginShell } from './unix'

export const MAC_FLAVOR: UnixFlavor = {
  id: 'darwin',
  shell: 'zsh',
  resolveScript: RESOLVE_SCRIPT,
  fallbackLocale: 'UTF-8',
  managedSettingsDir: '/Library/Application Support/ClaudeCode',
  desktopSessionsDirs: () => [
    join(homedir(), 'Library', 'Application Support', 'Claude', 'claude-code-sessions')
  ]
}

export function createMacPlatform(shell?: LoginShell, direct?: DirectRun): HostPlatform {
  return createUnixPlatform(MAC_FLAVOR, shell, direct)
}

export const macPlatform: HostPlatform = createMacPlatform()
