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
import type { Logger } from '../../ports/logger'
import type { MenuHost } from '../../ports/menu-host'
import type { Page } from '../../ports/page'
import type { Quit, StopFromWindowDependencies } from '../../quit'
import type { Terminals } from '../../terminal'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { showTerminalElsewhere } from './terminal'
import { environmentPathIn, reportSessionProgress } from './window'
import type { SessionId } from '../../../shared/brands'

export interface SessionsDependencies {
  resume: ResumeDependencies
  stop: StopFromWindowDependencies
  /** Beenden aus einem Fenster, mit dem Zustand aus dem Zusammenbau (technik/170). */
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
    Partial<Pick<Sessions, 'isInboxSession'>>
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusPage'>
  /** Das Rechtsklick-Menü einer Kachel (Port `MenuHost`). */
  menus: Pick<MenuHost, 'popup'>
  terminals: Pick<Terminals, 'terminalOwner' | 'resumingWindow'>
  log: Pick<Logger, 'error'>
}

/** Ist die Session schon in einem anderen Fenster, kommt dieses nach vorn. */
async function resumeFrom(
  dependencies: ResumeDependencies,
  { list, registry, terminals }: Pick<SessionsDependencies, 'list' | 'registry' | 'terminals'>,
  sessionId: SessionId,
  asking: Page
): Promise<ResumeSessionResult> {
  if (await list.isInboxSession?.(sessionId))
    return { outcome: 'failed', failure: { kind: 'gone', message: messages().failures.resume.noHistory } }
  if (await showTerminalElsewhere(sessionId, asking, { sessions: list, registry, terminals }))
    return { outcome: 'elsewhere' }
  if (terminals.terminalOwner(sessionId)) return { outcome: 'resumed' }
  const path = environmentPathIn(registry)(asking)
  const result = await resumeSession(dependencies, path, sessionId, asking)
  if (result.outcome === 'elsewhere') {
    // Dort steht das Terminal noch aus. Dann kommt nur das Fenster nach vorn.
    const other = terminals.resumingWindow(sessionId)
    if (other !== undefined) registry.focusPage(other)
  }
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
        if (await list.isInboxSession?.(sessionId)) return { ok: true as const, stopped: false }
        return dependencies.quit.stopFromWindow(dependencies.stop, sessionId, title, sender, (phase) =>
          reportSessionProgress(sender, { kind: 'stop', requestId, sessionId, phase })
        )
      }),
    rename: ({ sessionId, name }, sender) =>
      renameSession(dependencies.rename, environmentPathOf(sender), sessionId, name),
    archive: (sessionId, sender) => archiveSession(dependencies.archive, environmentPathOf(sender), sessionId),
    showMenu: ({ sessionId, entries }, sender) => void showSessionMenu(dependencies.menus, sessionId, entries, sender)
  })
}
