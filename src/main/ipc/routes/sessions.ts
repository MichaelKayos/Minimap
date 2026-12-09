/** Anfragen des Bereichs Sessions. */
import { sessions } from '../../../shared/contract/sessions'
import type { ResumeSessionResult } from '../../../shared/session'
import { logError } from '../../logger'
import { timeOperation } from '../../../shared/timing'
import { archiveSession, type ArchiveDependencies } from '../../archive'
import { renameSession, type RenameDependencies } from '../../rename/rename'
import { resumeSession, resumingWindow, type ResumeDependencies } from '../../resume'
import { showSessionMenu } from '../../session-menu'
import { cwdInEnvironment, environmentSessions, schedulePush, sessionHistory, sessionOverviews } from '../../sessions'
import { historyInEnvironment } from '../../session-history'
import type { Page } from '../../ports/page'
import type { StopDependencies } from '../../stop'
import { stopFromWindow } from '../../stop-from-window'
import { stopAnswerReceived } from '../../stop-question'
import { terminalOwner } from '../../terminals'
import { windowRegistry } from '../../window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'
import { showTerminalElsewhere } from './terminal'
import { environmentPathOf, reportSessionProgress } from './window'

export interface SessionsDependencies {
  resume: ResumeDependencies
  stop: StopDependencies
  rename: RenameDependencies
  archive: ArchiveDependencies
}

/** Ist die Session schon in einem anderen Fenster, kommt dieses nach vorn. */
async function resumeFrom(
  dependencies: ResumeDependencies,
  sessionId: string,
  asking: Page
): Promise<ResumeSessionResult> {
  if (await showTerminalElsewhere(sessionId, asking)) return { outcome: 'elsewhere' }
  if (terminalOwner(sessionId)) return { outcome: 'resumed' }
  const path = environmentPathOf(asking)
  const result = await resumeSession(dependencies, path, sessionId, asking)
  if (result.outcome === 'elsewhere') {
    // Dort steht das Terminal noch aus. Dann kommt nur das Fenster nach vorn.
    const other = resumingWindow(sessionId)
    if (other) windowRegistry().focusPage(other.id)
  }
  // Die Liste kann vom Stand vor dem Fortsetzen sein.
  schedulePush()
  return result
}

export function routeSessions(router: AppRouter, dependencies: SessionsDependencies): Disposable {
  return disposeAll([
    router.handle(sessions.list, async (_input, sender) => {
      const environment = windowRegistry().environmentOf(sender)
      if (!environment) return []
      try {
        return await timeOperation('sessions:list', () => environmentSessions(environment.path))
      } catch (error) {
        logError('sessions:list', error)
        throw error
      }
    }),
    // Nur aus der Umgebung dieses Fensters (A17).
    router.handle(sessions.history, (sessionId, sender) =>
      timeOperation('sessions:history', () => historyInEnvironment(
        { cwdInEnvironment, historyOf: sessionHistory }, environmentPathOf(sender), sessionId
      ))
    ),
    router.handle(sessions.overviews, () => sessionOverviews()),
    router.handle(sessions.resume, (sessionId, sender) =>
      resumeFrom(dependencies.resume, sessionId, sender)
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
    router.on(sessions.showMenu, ({ sessionId, entries }, sender) =>
      showSessionMenu(sessionId, entries, sender)
    )
  ])
}
