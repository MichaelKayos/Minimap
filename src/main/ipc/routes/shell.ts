/** Anfragen des Bereichs Shell: „Neues Terminal“ (terminal/42). */
import { shell } from '../../../shared/contract/shell'
import type { ShellOpened } from '../../../shared/terminal'
import type { HostPlatform } from '../../ports/host-platform'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Terminals } from '../../terminal'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'

interface ShellDependencies {
  platform: Pick<HostPlatform, 'shellTerminal'>
  terminals: Pick<Terminals, 'openShell' | 'writeShell' | 'resizeShell' | 'ackShell' | 'shellsOf' | 'forgetShell'>
  registry: Pick<WindowRegistry, 'environmentOf'>
}

export function routeShell(router: AppRouter, { platform, terminals, registry }: ShellDependencies): Disposable {
  return router.area(shell, {
    /** Im Wurzelordner der Umgebung des Fensters; ohne Umgebung keine Shell. */
    open: ({ shellId, size }, sender): ShellOpened => {
      const environment = sender.isDestroyed() ? null : registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'no-environment' }
      // Nach dem Neuladen bleibt es bei der Shell, die schon läuft, mit ihrem Ordner (terminal/48).
      const running = terminals.openShell(sender, shellId, size, {
        command: platform.shellTerminal(),
        cwd: environment.path
      })
      return { ok: true, ...running }
    },
    kept: (_input, sender) => (sender.isDestroyed() ? [] : terminals.shellsOf(sender)),
    forget: ({ shellId }, sender) => terminals.forgetShell(sender, shellId),
    write: ({ shellId, data }, sender) => terminals.writeShell(sender, shellId, data),
    resize: ({ shellId, size }, sender) => terminals.resizeShell(sender, shellId, size),
    ack: ({ shellId, chars }, sender) => terminals.ackShell(sender, shellId, chars)
  })
}
