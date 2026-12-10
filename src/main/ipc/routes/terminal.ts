/** Anfragen des Bereichs Terminal. */
import { terminal } from '../../../shared/contract/terminal'
import { Failed } from '../../../shared/failure'
import type { TerminalSize } from '../../../shared/terminal'
import type { ClaudeData } from '../../ports/claude-data'
import type { Logger } from '../../ports/logger'
import type { Page } from '../../ports/page'
import { messages } from '../../../shared/i18n/current'
import { timeOperation } from '../../../shared/util/timing'
import type { Sessions } from '../../sessions'
import type { Terminals } from '../../terminal/terminals'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { disposeAll } from '../../lifecycle/dispose-all'

/**
 * Ist die Session in einem anderen Fenster offen, kommt es nach vorn und zeigt sie.
 * Nur für Sessions der Umgebung des fragenden Fensters (Nachlauf 01).
 */
export async function showTerminalElsewhere(
  sessionId: string,
  asking: Page,
  {
    sessions,
    registry,
    terminals
  }: {
    sessions: Pick<Sessions, 'sessionInEnvironment'>
    registry: TerminalDependencies['registry']
    terminals: Pick<Terminals, 'terminalOwner'>
  }
): Promise<boolean> {
  const owner = terminals.terminalOwner(sessionId)
  if (!owner || owner.id === asking.id) return false
  const environment = registry.environmentOf(asking)
  if (!environment || !(await sessions.sessionInEnvironment(environment.path, sessionId))) return false
  // Das Fenster kann beim Warten zugegangen sein.
  if (owner.isDestroyed() || terminals.terminalOwner(sessionId)?.id !== owner.id) return false
  registry.focusPage(owner.id)
  publish(owner, terminal.show, sessionId)
  return true
}

/**
 * `false`: Ein anderes Fenster hat die Session schon offen, reserviert oder
 * fortgesetzt, oder die Seite lud beim Warten neu (terminal/23). Worauf das
 * Anhängen wartet und in welcher Reihenfolge, entscheidet `nextAccess`
 * (`shared/sessions/session-access.ts`); hier stehen nur Nachschlagen und Prüfen.
 */
function attach(
  sessionId: string,
  size: TerminalSize,
  asking: Page,
  dependencies: TerminalDependencies
): Promise<boolean> {
  const { sessions, data, registry, terminals, log } = dependencies
  return terminals.attachSession(sessionId, size, asking, {
    environment: asking.isDestroyed() ? undefined : registry.environmentOf(asking)?.path,
    // Eine gestoppte Session ist noch nicht gelistet. Erst `attach` weckt sie.
    lookUp: async () =>
      (await sessions.listedNow(sessionId))?.attachId ??
      // Die gemeinsame Abfrage kann begonnen haben, bevor die Session lief.
      (await sessions.listedAfresh(sessionId))?.attachId ??
      (await data.liveJobAttachId(sessionId)),
    async check({ attachId, own }) {
      // Erst nach dem Warten: Das Fenster kann inzwischen zu sein.
      const environment = asking.isDestroyed() ? null : registry.environmentOf(asking)
      // Vor der Fehlermeldung: Ein anderes Fenster kann schneller gewesen sein.
      const owner = terminals.terminalOwner(sessionId)
      if (owner && owner.id !== asking.id) return false
      if (!environment || !attachId) {
        // Mit dem, was die App dazu wusste: Der Fehler lässt sich sonst nicht nachvollziehen.
        const reason = new Error(
          `Keine kurze ID für ${sessionId} (Umgebung: ${!!environment}, aus eigenem Start oder Fortsetzen: ${own}).`
        )
        log.error('Session anhängen', reason)
        throw new Failed('elsewhere', messages().failures.common.notInBackground)
      }
      // Was dieses Fenster nicht selbst gestartet oder fortgesetzt hat, muss in seiner
      // Umgebung stehen: sonst könnte ein Fenster in eine fremde Session schreiben (Nachlauf 01).
      if (!own && !(await sessions.sessionInEnvironment(environment.path, sessionId))) {
        throw new Failed('elsewhere', messages().failures.common.notInBackground)
      }
      return { id: sessionId, attachId, cwd: environment.path }
    }
  })
}

export interface TerminalDependencies {
  data: Pick<ClaudeData, 'liveJobAttachId'>
  sessions: Pick<Sessions, 'listedNow' | 'listedAfresh' | 'sessionInEnvironment'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusPage'>
  /** Die Terminals und der Zugang zu den Sessions, einmal im Zusammenbau gebaut. */
  terminals: Pick<
    Terminals,
    'attachSession' | 'terminalOwner' | 'writeTerminal' | 'resizeTerminal' | 'detachTerminal' | 'terminalScreenReceived'
  >
  log: Logger
}

export function routeTerminal(router: AppRouter, dependencies: TerminalDependencies): Disposable {
  const { terminals } = dependencies
  return disposeAll(
    [
      router.handle(terminal.showElsewhere, (sessionId, sender) =>
        showTerminalElsewhere(sessionId, sender, dependencies)
      ),
      router.handle(terminal.attach, ({ sessionId, size }, sender) =>
        timeOperation('terminal:attach', () => attach(sessionId, size, sender, dependencies))
      ),
      router.on(terminal.write, ({ sessionId, data }, sender) => terminals.writeTerminal(sessionId, data, sender)),
      router.on(terminal.resize, ({ sessionId, size }, sender) => terminals.resizeTerminal(sessionId, size, sender)),
      router.on(terminal.detach, ({ sessionId, movedTo }, sender) =>
        terminals.detachTerminal(sessionId, sender, movedTo)
      ),
      router.on(terminal.sendScreen, ({ requestId, screen }, sender) =>
        terminals.terminalScreenReceived(requestId, screen, sender)
      )
    ],
    dependencies.log
  )
}
