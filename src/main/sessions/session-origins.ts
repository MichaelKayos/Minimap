import type { AbsolutePath, SessionId } from '../../shared/brands'
import { isFurtherAccount } from '../../shared/accounts/instance'
import type { Session, SessionList } from '../../shared/session'
import type { OriginStores } from '../ports/session-origins'
import type { Logger } from '../ports/logger'
import type { ClaudeCli } from '../ports/claude-cli'
import type { ClaudeData, LocatedSession, TranscriptIndex, DesktopArchive } from '../ports/claude-data'
import type { ActivityWatch } from './activity'
import { sessionsOf, type EnvironmentFolders, type StartedFromSource } from './session-list'
import { createStartedFromScanner } from './started-from'
import { withAutomatic } from '../../shared/sessions/automatic'

/** Welche Konten in der letzten Liste fehlen (mehrere-konten/03): So sieht eine Teilliste nie vollständig aus. */
export function unreadAccounts({ unreadAccounts: unread }: ClaudeData): Pick<SessionList, 'unreadAccounts'> {
  const accounts = unread?.() ?? []
  return accounts.length ? { unreadAccounts: [...accounts] } : {}
}

/** Herkunft und automatische Starts gemeinsam ergänzen, unabhängig vom Fenster. */
export function sessionOrigins(
  stores: OriginStores,
  log: Pick<Logger, 'error'>,
  schedulePush: () => void,
  visibleFoldersOf: (path: AbsolutePath) => Promise<EnvironmentFolders>,
  { accountOf }: Pick<ClaudeCli, 'accountOf'> = {}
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

  /** Nennt an jeder Session eines weiteren Kontos dessen Instanz (mehrere-konten/03), auch ohne Transkript. */
  function withAccounts(sessions: Session[]): Session[] {
    if (!accountOf) return sessions
    return sessions.map((session) => {
      const account = accountOf(session.id)
      return account !== undefined && isFurtherAccount(account) ? { ...session, account } : session
    })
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
    return withAccounts(withAutomatic(listed, automatic.ids()))
  }

  return { markAutomatic, listedSessions }
}
