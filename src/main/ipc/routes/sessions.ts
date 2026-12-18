/** Anfragen des Bereichs Sessions. */
import { sessions } from '../../../shared/contract/sessions'
import type { ResumeSessionResult } from '../../../shared/session'
import { timeOperation } from '../../../shared/util/timing'
import { messages } from '../../../shared/i18n/current'
import {
  archiveSession,
  type ArchiveDependencies,
  resumeSession,
  type ResumeDependencies,
  type Sessions,
  historyInEnvironment
} from '../../sessions'
import { renameSession, type RenameDependencies } from '../../rename'
import { showSessionMenu } from '../../menu'
import type { ConnectionScopes } from '../../page/connection-scope'
import type { Logger } from '../../ports/logger'
import type { MenuHost } from '../../ports/menu-host'
import type { WindowConnection } from '../../ports/connection'
import type { Quit, StopFromWindowDependencies } from '../../quit'
import type { Terminals } from '../../terminal'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { environmentPathIn, reportSessionProgress } from './window'
import type { SessionId } from '../../../shared/brands'
import { manualReservation, type ManualCheckout } from './manual-reservation'

export interface SessionsDependencies {
  checkout?: ManualCheckout
  resume: ResumeDependencies
  stop: StopFromWindowDependencies
  /** Beenden aus einem Fenster, mit dem Zustand aus dem Zusammenbau (architecture/94). */
  quit: Pick<Quit, 'stopFromWindow' | 'stopAnswerReceived'>
  rename: RenameDependencies
  archive: ArchiveDependencies
  /** Die Sessions-Daten aus dem Zusammenbau (`sessions/sessions.ts`). */
  list: Pick<
    Sessions,
    | 'cwdInEnvironment'
    | 'environmentList'
    | 'schedulePush'
    | 'sessionHistory'
    | 'sessionOverviews'
    | 'sessionInEnvironment'
  > &
    Partial<Pick<Sessions, 'isHiddenSession'>>
  registry: Pick<WindowRegistry, 'environmentOf'>
  /** Das Rechtsklick-Menü einer Kachel (Port `MenuHost`). */
  menus: Pick<MenuHost, 'popup'>
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  terminals: Pick<Terminals, 'terminalOwner'>
  log: Pick<Logger, 'error'>
}

/** Die Oberfläche entscheidet nach der Antwort, ob sie das andere Fenster noch zeigen will. */
async function resumeFrom(
  dependencies: ResumeDependencies,
  {
    list,
    registry,
    scopes,
    terminals,
    checkout
  }: Pick<SessionsDependencies, 'list' | 'registry' | 'scopes' | 'terminals' | 'checkout'>,
  sessionId: SessionId,
  asking: WindowConnection
): Promise<ResumeSessionResult> {
  const scope = scopes.scopeOf(asking)
  const path = registry.environmentOf(asking)?.path
  if (list.isHiddenSession && (await list.isHiddenSession(sessionId)))
    return { outcome: 'failed', failure: { kind: 'gone', message: messages().failures.resume.noHistory } }
  const owner = terminals.terminalOwner(sessionId)
  const allowedElsewhere =
    owner !== undefined &&
    owner.id !== asking.id &&
    path !== undefined &&
    (await list.sessionInEnvironment(path, sessionId))
  if (!scope.alive || asking.isClosed() || registry.environmentOf(asking)?.path !== path)
    return { outcome: 'elsewhere' }
  const currentOwner = terminals.terminalOwner(sessionId)
  if (currentOwner && !currentOwner.isClosed()) {
    return { outcome: allowedElsewhere && currentOwner.id !== asking.id ? 'elsewhere' : 'resumed' }
  }
  const root = path ?? environmentPathIn(registry)(asking)
  const current = () => scope.alive && !asking.isClosed() && registry.environmentOf(asking)?.path === root
  const guarded: ResumeDependencies = checkout
    ? {
        ...dependencies,
        canLaunch: async () => (!dependencies.canLaunch || (await dependencies.canLaunch())) && current(),
        reserveManual: manualReservation(checkout, root, current, sessionId, sessionId)
      }
    : dependencies
  const result = await resumeSession(guarded, root, sessionId, asking)
  // Die Liste kann vom Stand vor dem Fortsetzen sein.
  list.schedulePush()
  return result
}

export function routeSessions(router: AppRouter, dependencies: SessionsDependencies): Disposable {
  const { list, registry, log } = dependencies
  const environmentPathOf = environmentPathIn(registry)
  return router.area(sessions, {
    list: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      // Ohne Umgebung leer; jeder echte Stand ist neuer.
      if (!environment) return { revision: 0, sessions: [] }
      try {
        return await timeOperation('sessions:list', () => list.environmentList(environment.path))
      } catch (error) {
        log.error('sessions:list', error)
        throw error
      }
    },
    // Nur aus der Umgebung dieses Fensters (A17).
    history: (sessionId, sender) =>
      timeOperation('sessions:history', () =>
        historyInEnvironment(
          { cwdInEnvironment: list.cwdInEnvironment, historyOf: list.sessionHistory },
          environmentPathOf(sender),
          sessionId
        )
      ),
    overviews: () => list.sessionOverviews(),
    resume: (sessionId, sender) => resumeFrom(dependencies.resume, dependencies, sessionId, sender),
    answerStop: ({ requestId, confirmed }, sender) =>
      dependencies.quit.stopAnswerReceived(requestId, confirmed, sender),
    stop: ({ sessionId, title, requestId }, sender) =>
      timeOperation('sessions:stop', async () => {
        if (await list.isHiddenSession?.(sessionId)) return { ok: true as const, stopped: false }
        return dependencies.quit.stopFromWindow(dependencies.stop, sessionId, title, sender, (phase) =>
          reportSessionProgress(sender, { kind: 'stop', requestId, sessionId, phase })
        )
      }),
    rename: ({ sessionId, name }, sender) =>
      renameSession(dependencies.rename, environmentPathOf(sender), sessionId, name),
    archive: (sessionId, sender) => archiveSession(dependencies.archive, environmentPathOf(sender), sessionId),
    showMenu: ({ sessionId, entries }, sender) =>
      void showSessionMenu(dependencies.menus, sessionId, entries, sender, dependencies.scopes.scopeOf(sender))
  })
}
