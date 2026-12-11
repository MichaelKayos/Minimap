/** Anfragen des Bereichs Terminal. */
import { terminal } from '../../../shared/contract/terminal'
import type { Failure } from '../../../shared/failure'
import type { AttachSessionResult, TerminalSize } from '../../../shared/terminal'
import type { ClaudeData } from '../../ports/claude-data'
import type { Logger } from '../../ports/logger'
import type { Page } from '../../ports/page'
import { messages } from '../../../shared/i18n/current'
import { timeOperation } from '../../../shared/util/timing'
import type { Sessions } from '../../sessions'
import type { Terminals } from '../../terminal'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { SessionId } from '../../../shared/brands'

/**
 * Ist die Session in einem anderen Fenster offen, kommt es nach vorn und zeigt sie.
 * Nur für Sessions der Umgebung des fragenden Fensters (Nachlauf 01).
 */
export async function showTerminalElsewhere(
  sessionId: SessionId,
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

/** Die Session läuft nicht im Hintergrund dieser Umgebung: Dieses Fenster hängt sie nicht an. */
const notInBackground = (): Failure => ({ kind: 'elsewhere', message: messages().failures.common.notInBackground })

/**
 * `attached: false`: Ein anderes Fenster hat die Session schon offen, reserviert oder
 * fortgesetzt, oder die Seite lud beim Warten neu (terminal/23). Worauf das
 * Anhängen wartet und in welcher Reihenfolge, entscheidet `nextAccess`
 * (`shared/sessions/session-access.ts`); hier stehen nur Nachschlagen und Prüfen.
 */
function attach(
  { sessionId, size, connection }: { sessionId: SessionId; size: TerminalSize; connection?: string },
  asking: Page,
  dependencies: TerminalDependencies
): Promise<AttachSessionResult> {
  const { sessions, data, registry, terminals, log } = dependencies
  if (asking.isDestroyed()) return Promise.resolve({ ok: false, failure: notInBackground() })
  return terminals.attachSession(sessionId, size, asking, {
    ...(connection !== undefined && { connection }),
    environment: registry.environmentOf(asking)?.path,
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
        return notInBackground()
      }
      // Was dieses Fenster nicht selbst gestartet oder fortgesetzt hat, muss in seiner
      // Umgebung stehen: sonst könnte ein Fenster in eine fremde Session schreiben (Nachlauf 01).
      if (!own && !(await sessions.sessionInEnvironment(environment.path, sessionId))) return notInBackground()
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
  return router.area(terminal, {
    showElsewhere: (sessionId, sender) => showTerminalElsewhere(sessionId, sender, dependencies),
    attach: (input, sender) => timeOperation('terminal:attach', () => attach(input, sender, dependencies)),
    write: ({ sessionId, data }, sender) => terminals.writeTerminal(sessionId, data, sender),
    resize: ({ sessionId, size }, sender) => terminals.resizeTerminal(sessionId, size, sender),
    detach: ({ sessionId, movedTo, connection }, sender) =>
      terminals.detachTerminal(sessionId, sender, movedTo, connection),
    sendScreen: ({ requestId, screen }, sender) => terminals.terminalScreenReceived(requestId, screen, sender)
  })
}
