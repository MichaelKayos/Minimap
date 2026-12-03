/** Anfragen des Bereichs Terminal. */
import type { WebContents } from 'electron'
import { terminal } from '../../../shared/contract/terminal'
import type { TerminalSize } from '../../../shared/terminal'
import { mayAttach } from '../../new-session'
import { timeOperation } from '../../performance'
import type { Platform } from '../../platform'
import { releaseResume, resumeClaimFor, type ResumeClaim } from '../../resume'
import { listedNow } from '../../sessions'
import { undisturbedByStop } from '../../stop'
import {
  attachTerminal,
  resizeTerminal,
  terminalOwner,
  terminalScreenReceived,
  writeTerminal,
  type TerminalSpawner
} from '../../terminals'
import { environmentOf, focusWindowOf } from '../../windows'
import { publish } from '../publish'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

/** Ist die Session in einem anderen Fenster offen, kommt es nach vorn und zeigt sie. */
export function showTerminalElsewhere(sessionId: string, asking: WebContents): boolean {
  const owner = terminalOwner(sessionId)
  if (!owner || owner === asking) return false
  focusWindowOf(owner)
  publish(owner, terminal.show, sessionId)
  return true
}

/** `false`: Ein anderes Fenster hat die Session schon offen. */
async function attach(
  sessionId: string,
  size: TerminalSize,
  asking: WebContents,
  dependencies: TerminalDependencies
): Promise<boolean> {
  if (!(await mayAttach(sessionId, asking))) return false
  const claim = await resumeClaimFor(sessionId, asking)
  if (!claim) return false
  try {
    return await attachNow(sessionId, size, asking, claim, dependencies)
  } finally {
    releaseResume(sessionId, asking)
  }
}

async function attachNow(
  sessionId: string,
  size: TerminalSize,
  asking: WebContents,
  claim: ResumeClaim,
  dependencies: TerminalDependencies
): Promise<boolean> {
  // Eine gestoppte Session ist noch nicht gelistet. Erst `attach` weckt sie.
  // Bis zum Start darf kein Beenden dazwischenkommen: `attach` weckte sie wieder.
  const attachId = await undisturbedByStop(
    sessionId,
    async () => claim.attachId ?? (await listedNow(sessionId))?.attachId
  )
  // Erst nach dem Warten: Das Fenster kann inzwischen zu sein.
  const environment = asking.isDestroyed() ? null : environmentOf(asking)
  // Vor der Fehlermeldung: Ein anderes Fenster kann schneller gewesen sein.
  const owner = terminalOwner(sessionId)
  if (owner && owner !== asking) return false
  if (!environment || !attachId) throw new Error('Die Session läuft nicht im Hintergrund.')
  const session = { id: sessionId, attachId, cwd: environment.path }
  return attachTerminal(dependencies.platform, session, size, asking, dependencies.spawnPty)
}

export interface TerminalDependencies {
  platform: Pick<Platform, 'claudeTerminal' | 'canSignalTerminalProcess'>
  /** Ohne gilt node-pty im Hauptprozess. */
  spawnPty: TerminalSpawner | undefined
}

export function routeTerminal(router: AppRouter, dependencies: TerminalDependencies): Disposable {
  return disposeAll([
    router.handle(terminal.showElsewhere, (sessionId, sender) => showTerminalElsewhere(sessionId, sender)),
    router.handle(terminal.attach, ({ sessionId, size }, sender) =>
      timeOperation('terminal:attach', () => attach(sessionId, size, sender, dependencies))
    ),
    router.on(terminal.write, ({ sessionId, data }, sender) => writeTerminal(sessionId, data, sender)),
    router.on(terminal.resize, ({ sessionId, size }, sender) => resizeTerminal(sessionId, size, sender)),
    router.on(terminal.sendScreen, ({ requestId, screen }, sender) =>
      terminalScreenReceived(requestId, screen, sender)
    )
  ])
}
