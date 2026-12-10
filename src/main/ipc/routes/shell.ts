/** Anfragen des Bereichs Shell: „Neues Terminal“ (terminal/42). */
import { shell } from '../../../shared/contract/shell'
import type { ShellOpened } from '../../../shared/terminal'
import type { ShellProgram } from '../../../shared/terminal/shell-program'
import type { HostPlatform } from '../../ports/host-platform'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Terminals } from '../../terminal'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'

interface ShellDependencies {
  platform: Pick<HostPlatform, 'shellTerminal'>
  terminals: Pick<Terminals, 'openShell' | 'writeShell' | 'resizeShell' | 'ackShell' | 'shellPrograms'>
  registry: Pick<WindowRegistry, 'environmentOf'>
}

export function routeShell(router: AppRouter, { platform, terminals, registry }: ShellDependencies): Disposable {
  return router.area(shell, {
    /** Im Wurzelordner der Umgebung des Fensters; ohne Umgebung keine Shell. */
    open: ({ shellId, size }, sender): ShellOpened => {
      const environment = sender.isDestroyed() ? null : registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'no-environment' }
      const command = platform.shellTerminal()
      terminals.openShell(sender, shellId, size, { command, cwd: environment.path })
      return { ok: true, shell: command.name, folder: environment.path }
    },
    write: ({ shellId, data }, sender) => terminals.writeShell(sender, shellId, data),
    resize: ({ shellId, size }, sender) => terminals.resizeShell(sender, shellId, size),
    ack: ({ shellId, chars }, sender) => terminals.ackShell(sender, shellId, chars),
    /** Nur Shells dieses Fensters; eine, die nicht offen ist, hat kein Programm (terminal/49). */
    program: async ({ shellId }, sender): Promise<ShellProgram> => {
      const [found] = await terminals.shellPrograms({ owner: sender, shellId })
      return found?.program ?? { running: false }
    }
  })
}
