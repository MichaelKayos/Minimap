import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { Session } from '../../shared/session'
import type { OriginStores } from '../ports/session-origins'
import type { Logger } from '../ports/logger'
import type { LocatedSession, TranscriptIndex, DesktopArchive } from '../ports/claude-data'
import type { ActivityWatch } from './activity'
import { sessionsOf, type EnvironmentFolders, type StartedFromSource } from './session-list'
import { createStartedFromScanner } from './started-from'
import { withAutomatic } from '../../shared/sessions/automatic'

/** Herkunft und automatische Starts gemeinsam ergänzen, unabhängig vom Fenster. */
export function sessionOrigins(
  stores: OriginStores,
  log: Pick<Logger, 'error'>,
  schedulePush: () => void,
  visibleFoldersOf: (path: AbsolutePath) => Promise<EnvironmentFolders>
) {
  let startedFromSource: StartedFromSource | undefined

  /** Merkt sich in `userData/started-from.json`, welche Session welche gestartet hat. */
  function startedFrom(): StartedFromSource {
    if (!startedFromSource) {
      const store = stores.startedFrom
      const scanner = createStartedFromScanner(store, schedulePush, (error) =>
        log.error('Sessions gestartet aus', error)
      )
      startedFromSource = { pairs: () => store.pairs(), scan: scanner.request }
    }
    return startedFromSource
  }

  /** Die Sessions, die der Autopilot gestartet hat (always-on-agents/06), in `userData/automatic-sessions.json`. */
  const automatic = stores.automatic

  /**
   * Merkt die Session als „automatisch“ und meldet die Liste neu: Die Kachel
   * steht schon im Raster, wenn der Start zurückkommt. Scheitert das Schreiben,
   * steht das nur im Protokoll; die Session läuft trotzdem.
   */
  function markAutomatic(sessionId: SessionId): void {
    const result = automatic.add(sessionId)
    if (typeof result !== 'boolean') log.error('Session als automatisch merken', result.reason)
    else if (result) schedulePush()
  }

  /** Die Sessions einer Umgebung, wie sie ans Fenster gehen, mit dem Zeichen „automatisch“. */
  async function listedSessions(
    environmentPath: AbsolutePath,
    all: LocatedSession[],
    watched: TranscriptIndex,
    desktop: DesktopArchive,
    live: ActivityWatch
  ): Promise<Session[]> {
    const listed = await sessionsOf(await visibleFoldersOf(environmentPath), all, watched, desktop, live, startedFrom())
    return withAutomatic(listed, automatic.ids())
  }

  return { markAutomatic, listedSessions }
}
