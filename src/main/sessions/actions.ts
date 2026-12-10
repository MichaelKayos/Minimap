/**
 * Was die Aktionen an einer Session brauchen: Fortsetzen, Beenden, Umbenennen und
 * Archivieren (technik/168). Die Bündel entstehen aus den Sessions-Daten, nicht im
 * Zusammenbau; `app/compose.ts` reicht sie an die Routen und an die Rückfrage beim Beenden.
 */
import { setTimeout as pause } from 'node:timers/promises'
import type { ScopeOf } from '../page/window-scope'
import type { ClaudeCli } from '../ports/claude-cli'
import type { ClaudeData } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { DialogHost } from '../ports/host-dialog'
import type { HostPlatform } from '../ports/host-platform'
import { isStopping, type StopDependencies } from '../quit/stop'
import type { StopFromWindowDependencies } from '../quit/stop-from-window'
import type { RenameDependencies } from '../rename/rename'
import { terminalForRenaming } from '../terminal/terminals'
import type { ArchiveDependencies } from './archive'
import type { Sessions } from './index'
import { isResuming, type ResumeDependencies } from './resume'

/** Was die Aktionen außer den Sessions-Daten brauchen. Kommt aus dem Zusammenbau. */
interface ActionSources {
  platform: Pick<HostPlatform, 'id'>
  cli: ClaudeCli
  data: Pick<ClaudeData, 'renameSession' | 'archiveSession'>
  files: Pick<EnvironmentFiles, 'folderAt'>
  /** Meldungen ohne Fenster beim Beenden aus dem Fenster. */
  dialog: Pick<DialogHost, 'message'>
  scopeOf: ScopeOf
}

/** Die Bündel je Aktion, wie die Routen der Sessions sie nehmen (`ipc/routes/sessions.ts`). */
interface SessionActions {
  resume: ResumeDependencies
  stop: StopFromWindowDependencies
  rename: RenameDependencies
  archive: ArchiveDependencies
}

export function sessionActions(sessions: Sessions, sources: ActionSources): SessionActions {
  const { platform, cli, data, files, dialog, scopeOf } = sources
  const { continuationOf, listedAfresh, invalidateSessionMetadata } = sessions
  const sessionsOf = (path: string) => sessions.environmentSessions(path, { fresh: true })

  const stop: StopDependencies = {
    platform,
    cli,
    listedNow: sessions.listedNow,
    listedAfresh,
    continuationOf,
    pushNow: sessions.pushNow,
    forgetLocation: sessions.forgetLocation,
    schedulePush: sessions.schedulePush
  }

  return {
    resume: {
      cli,
      files,
      whereabouts: sessions.whereabouts,
      cwdInEnvironment: sessions.cwdInEnvironment,
      sessionIdOf: sessions.sessionIdOfAttachId,
      continuationOf,
      scopeOf
    },
    stop: { ...stop, dialog, scopeOf },
    rename: {
      sessionsOf,
      listedAfresh,
      continuationOf,
      isChanging: (sessionId) => isResuming(sessionId) || isStopping(sessionId),
      terminalOf: terminalForRenaming,
      writeTitle: (sessionId, title, dir) => data.renameSession(sessionId, title, dir),
      schedulePush: invalidateSessionMetadata,
      pause: (milliseconds) => pause(milliseconds)
    },
    archive: {
      sessionsOf,
      archive: (sessionId, dir) => data.archiveSession(sessionId, dir),
      schedulePush: invalidateSessionMetadata
    }
  }
}
