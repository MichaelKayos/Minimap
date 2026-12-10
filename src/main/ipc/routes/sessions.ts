/** Anfragen des Bereichs Sessions. */
import { sessions } from '../../../shared/contract/sessions'
import type { ResumeSessionResult } from '../../../shared/session'
import { timeOperation } from '../../../shared/util/timing'
import { archiveSession, type ArchiveDependencies } from '../../sessions/archive'
import { renameSession, type RenameDependencies } from '../../rename/rename'
import { resumeSession, resumingWindow, type ResumeDependencies } from '../../sessions/resume'
import { showSessionMenu } from '../../menu/session-menu'
import type { Sessions } from '../../sessions'
import { historyInEnvironment } from '../../sessions/session-history'
import type { Logger } from '../../ports/logger'
import type { MenuHost } from '../../ports/menu-host'
import type { Page } from '../../ports/page'
import { stopFromWindow, type StopFromWindowDependencies } from '../../quit/stop-from-window'
import { stopAnswerReceived } from '../../quit/stop-question'
import { terminalOwner } from '../../terminal/terminals'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { disposeAll } from '../../lifecycle/dispose-all'
import { showTerminalElsewhere } from './terminal'
import { environmentPathIn, reportSessionProgress } from './window'

export interface SessionsDependencies {
  resume: ResumeDependencies
  stop: StopFromWindowDependencies
  rename: RenameDependencies
  archive: ArchiveDependencies
  /** Die Sessions-Daten aus dem Zusammenbau (`sessions/index.ts`). */
  list: Pick<
    Sessions,
    | 'cwdInEnvironment'
    | 'environmentList'
    | 'schedulePush'
    | 'sessionHistory'
    | 'sessionOverviews'
    | 'sessionInEnvironment'
  >
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusPage'>
  /** Das Rechtsklick-Menü einer Kachel (Port `MenuHost`). */
  menus: Pick<MenuHost, 'popup'>
  log: Pick<Logger, 'error'>
}

/** Ist die Session schon in einem anderen Fenster, kommt dieses nach vorn. */
async function resumeFrom(
  dependencies: ResumeDependencies,
  { list, registry }: Pick<SessionsDependencies, 'list' | 'registry'>,
  sessionId: string,
  asking: Page
): Promise<ResumeSessionResult> {
  if (await showTerminalElsewhere(sessionId, asking, { sessions: list, registry })) return { outcome: 'elsewhere' }
  if (terminalOwner(sessionId)) return { outcome: 'resumed' }
  const path = environmentPathIn(registry)(asking)
  const result = await resumeSession(dependencies, path, sessionId, asking)
  if (result.outcome === 'elsewhere') {
    // Dort steht das Terminal noch aus. Dann kommt nur das Fenster nach vorn.
    const other = resumingWindow(sessionId)
    if (other) registry.focusPage(other.id)
  }
  // Die Liste kann vom Stand vor dem Fortsetzen sein.
  list.schedulePush()
  return result
}

export function routeSessions(router: AppRouter, dependencies: SessionsDependencies): Disposable {
  const { list, registry, log } = dependencies
  const environmentPathOf = environmentPathIn(registry)
  return disposeAll(
    [
      router.handle(sessions.list, async (_input, sender) => {
        const environment = registry.environmentOf(sender)
        // Ohne Umgebung leer; jeder echte Stand ist neuer.
        if (!environment) return { revision: 0, sessions: [] }
        try {
          return await timeOperation('sessions:list', () => list.environmentList(environment.path))
        } catch (error) {
          log.error('sessions:list', error)
          throw error
        }
      }),
      // Nur aus der Umgebung dieses Fensters (A17).
      router.handle(sessions.history, (sessionId, sender) =>
        timeOperation('sessions:history', () =>
          historyInEnvironment(
            { cwdInEnvironment: list.cwdInEnvironment, historyOf: list.sessionHistory },
            environmentPathOf(sender),
            sessionId
          )
        )
      ),
      router.handle(sessions.overviews, () => list.sessionOverviews()),
      router.handle(sessions.resume, (sessionId, sender) =>
        resumeFrom(dependencies.resume, dependencies, sessionId, sender)
      ),
      router.on(sessions.answerStop, ({ requestId, confirmed }, sender) =>
        stopAnswerReceived(requestId, confirmed, sender)
      ),
      router.handle(sessions.stop, ({ sessionId, title, requestId }, sender) =>
        timeOperation('sessions:stop', () =>
          stopFromWindow(dependencies.stop, sessionId, title, sender, (phase) =>
            reportSessionProgress(sender, { kind: 'stop', requestId, sessionId, phase })
          )
        )
      ),
      router.handle(sessions.rename, ({ sessionId, name }, sender) =>
        renameSession(dependencies.rename, environmentPathOf(sender), sessionId, name)
      ),
      router.handle(sessions.archive, (sessionId, sender) =>
        archiveSession(dependencies.archive, environmentPathOf(sender), sessionId)
      ),
      router.on(
        sessions.showMenu,
        ({ sessionId, entries }, sender) => void showSessionMenu(dependencies.menus, sessionId, entries, sender)
      )
    ],
    log
  )
}
