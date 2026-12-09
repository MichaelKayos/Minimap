/** Anfragen des Bereichs Terminal. */
import { terminal } from '../../../shared/contract/terminal'
import { Failed } from '../../../shared/failure'
import type { TerminalSize } from '../../../shared/terminal'
import type { AttachId } from '../../ports/claude-cli'
import type { ClaudeData } from '../../ports/claude-data'
import type { HostPlatform } from '../../ports/host-platform'
import type { Logger } from '../../ports/logger'
import type { Page } from '../../ports/page'
import type { PtyPort } from '../../ports/pty'
import { messages } from '../../../shared/i18n/current'
import { mayAttach } from '../../sessions/new-session'
import { timeOperation } from '../../../shared/util/timing'
import { releaseResume, resumeClaimFor, type ResumeClaim } from '../../sessions/resume'
import type { Sessions } from '../../sessions'
import { undisturbedByStop } from '../../quit/stop'
import {
  attachStarting,
  attachTerminal,
  detachTerminal,
  resizeTerminal,
  terminalOwner,
  terminalsEnded,
  terminalScreenReceived,
  writeTerminal
} from '../../terminal/terminals'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf, WindowScope } from '../../page/window-scope'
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
    registry
  }: { sessions: Pick<Sessions, 'sessionInEnvironment'>; registry: TerminalDependencies['registry'] }
): Promise<boolean> {
  const owner = terminalOwner(sessionId)
  if (!owner || owner.id === asking.id) return false
  const environment = registry.environmentOf(asking)
  if (!environment || !(await sessions.sessionInEnvironment(environment.path, sessionId))) return false
  // Das Fenster kann beim Warten zugegangen sein.
  if (owner.isDestroyed() || terminalOwner(sessionId)?.id !== owner.id) return false
  registry.focusPage(owner.id)
  publish(owner, terminal.show, sessionId)
  return true
}

/** `false`: Ein anderes Fenster hat die Session schon offen. */
async function attach(
  sessionId: string,
  size: TerminalSize,
  asking: Page,
  dependencies: TerminalDependencies
): Promise<boolean> {
  // Größen, die während des Wartens kommen, gelten beim Start der PTY.
  const done = attachStarting(sessionId, asking)
  // Der Seitenaufruf, der fragt: Lädt die Seite beim Warten neu, ist er zu Ende (terminal/23).
  const scope = dependencies.scopeOf(asking)
  try {
    const started = await mayAttach(
      sessionId,
      asking,
      asking.isDestroyed() ? undefined : dependencies.registry.environmentOf(asking)?.path
    )
    if (!started) return false
    const claim = await resumeClaimFor(sessionId, asking)
    if (!claim) return false
    try {
      return await attachNow(sessionId, size, asking, scope, claim, dependencies, started.attachId)
    } finally {
      releaseResume(sessionId, asking)
    }
  } finally {
    done()
  }
}

async function attachNow(
  sessionId: string,
  size: TerminalSize,
  asking: Page,
  scope: WindowScope,
  claim: ResumeClaim,
  dependencies: TerminalDependencies,
  startedAttachId?: AttachId
): Promise<boolean> {
  // Eine gestoppte Session ist noch nicht gelistet. Erst `attach` weckt sie.
  // Eine eben gestartete oft auch nicht: Dann gilt die ID aus dem Start.
  // Bis zum Start darf kein Beenden dazwischenkommen: `attach` weckte sie wieder.
  const attachId = await undisturbedByStop(
    sessionId,
    async () =>
      claim.attachId ??
      startedAttachId ??
      (await dependencies.sessions.listedNow(sessionId))?.attachId ??
      // Die gemeinsame Abfrage kann begonnen haben, bevor die Session lief.
      (await dependencies.sessions.listedAfresh(sessionId))?.attachId ??
      (await dependencies.data.liveJobAttachId(sessionId))
  )
  // Erst nach dem Warten: Das Fenster kann inzwischen zu sein.
  const environment = asking.isDestroyed() ? null : dependencies.registry.environmentOf(asking)
  // Vor der Fehlermeldung: Ein anderes Fenster kann schneller gewesen sein.
  const owner = terminalOwner(sessionId)
  if (owner && owner.id !== asking.id) return false
  if (!environment || !attachId) {
    // Mit dem, was die App dazu wusste: Der Fehler lässt sich sonst nicht nachvollziehen.
    const reason = new Error(
      `Keine kurze ID für ${sessionId} (Umgebung: ${!!environment}, ` +
        `vom Fortsetzen: ${!!claim.attachId}, vom Start: ${!!startedAttachId}).`
    )
    dependencies.log.error('Session anhängen', reason)
    throw new Failed('elsewhere', messages().failures.common.notInBackground)
  }
  // Was dieses Fenster nicht selbst gestartet oder fortgesetzt hat, muss in seiner
  // Umgebung stehen: sonst könnte ein Fenster in eine fremde Session schreiben (Nachlauf 01).
  const ownStart = !!claim.attachId || !!startedAttachId
  if (!ownStart && !(await dependencies.sessions.sessionInEnvironment(environment.path, sessionId))) {
    throw new Failed('elsewhere', messages().failures.common.notInBackground)
  }
  // Ein endendes `attach` der Session läuft erst zu Ende, dann kommt das neue.
  await terminalsEnded(sessionId)
  // Eine neu geladene Seite fragt selbst noch einmal: Für den alten Aufruf startet keine PTY.
  if (!scope.alive) return false
  const session = { id: sessionId, attachId, cwd: environment.path }
  return attachTerminal(
    dependencies.platform,
    session,
    size,
    asking,
    dependencies.pty,
    dependencies.log,
    dependencies.scopeOf
  )
}

export interface TerminalDependencies {
  platform: Pick<HostPlatform, 'claudeTerminal'>
  data: Pick<ClaudeData, 'liveJobAttachId'>
  pty: PtyPort
  sessions: Pick<Sessions, 'listedNow' | 'listedAfresh' | 'sessionInEnvironment'>
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusPage'>
  scopeOf: ScopeOf
  log: Logger
}

export function routeTerminal(router: AppRouter, dependencies: TerminalDependencies): Disposable {
  return disposeAll(
    [
      router.handle(terminal.showElsewhere, (sessionId, sender) =>
        showTerminalElsewhere(sessionId, sender, dependencies)
      ),
      router.handle(terminal.attach, ({ sessionId, size }, sender) =>
        timeOperation('terminal:attach', () => attach(sessionId, size, sender, dependencies))
      ),
      router.on(terminal.write, ({ sessionId, data }, sender) => writeTerminal(sessionId, data, sender)),
      router.on(terminal.resize, ({ sessionId, size }, sender) => resizeTerminal(sessionId, size, sender)),
      router.on(terminal.detach, ({ sessionId, movedTo }, sender) => detachTerminal(sessionId, sender, movedTo)),
      router.on(terminal.sendScreen, ({ requestId, screen }, sender) =>
        terminalScreenReceived(requestId, screen, sender)
      )
    ],
    dependencies.log
  )
}
