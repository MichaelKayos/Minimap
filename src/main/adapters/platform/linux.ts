/**
 * Plattform Linux: wie macOS über die Login-Shell (ADR 0007), aber mit der
 * Shell des Nutzers. Ist sie zsh, gilt das Skript von macOS; sonst fragt die
 * App bash, auch wenn die Login-Shell etwa fish ist (deren Syntax ist eine
 * andere). Die Arbeit tut `unix.ts`.
 */
import { homedir, userInfo } from 'node:os'
import { basename, join } from 'node:path'
import { absolutePath } from '../../../shared/brands'
import type { HostPlatform } from '../../ports/host-platform'
import { BASH_RESOLVE_SCRIPT, RESOLVE_SCRIPT } from './darwin-runtime'
import type { ShellHost } from './shell-launch'
import { createUnixPlatform, type DirectRun, type LoginShell, type UnixFlavor } from './unix'

/** Die Login-Shell aus `SHELL`, sonst aus der Passwortdatei. */
function loginShellPath(): string | undefined {
  if (process.env['SHELL']) return process.env['SHELL']
  try {
    return userInfo().shell ?? undefined
  } catch {
    return undefined
  }
}

/** Welche Shell die App fragt, und mit welchem Skript. */
export function linuxShellFor(shellPath: string | undefined): Pick<UnixFlavor, 'shell' | 'resolveScript'> {
  if (shellPath && basename(shellPath) === 'zsh') return { shell: shellPath, resolveScript: RESOLVE_SCRIPT }
  if (shellPath && basename(shellPath) === 'bash') return { shell: shellPath, resolveScript: BASH_RESOLVE_SCRIPT }
  return { shell: 'bash', resolveScript: BASH_RESOLVE_SCRIPT }
}

/** Wie `XDG_CONFIG_HOME`, sonst `~/.config`. */
const configHome = (): string => process.env['XDG_CONFIG_HOME'] || join(homedir(), '.config')

/** Wie `XDG_DATA_HOME`, sonst `~/.local/share`. */
const dataHome = (): string => process.env['XDG_DATA_HOME'] || join(homedir(), '.local', 'share')

export function linuxFlavor(shellPath = loginShellPath()): UnixFlavor {
  return {
    id: 'linux',
    ...linuxShellFor(shellPath),
    fallbackLocale: 'C.UTF-8',
    // Wie Claude Code unter Linux.
    managedSettingsDir: '/etc/claude-code',
    // Eine Claude-Desktop-App gibt es für Linux nicht offiziell; fehlt der Ordner, ist die Liste leer.
    desktopSessionsDirs: () => [join(configHome(), 'Claude', 'claude-code-sessions')],
    defaultProfileDirs: () => ({
      userData: absolutePath(join(configHome(), 'Minimap')),
      sandboxes: absolutePath(join(dataHome(), 'minimap', 'sandboxes'))
    })
  }
}

export function createLinuxPlatform(
  shell?: LoginShell,
  direct?: DirectRun,
  shellPath?: string,
  shellHost?: ShellHost
): HostPlatform {
  return createUnixPlatform(linuxFlavor(shellPath), shell, direct, shellHost)
}

export const linuxPlatform: HostPlatform = createLinuxPlatform()
