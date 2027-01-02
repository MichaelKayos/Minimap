import { sessionControl } from './session-control'
/**
 * Was die Aktionen an einer Session brauchen: Fortsetzen, Beenden, Umbenennen und
 * Archivieren (architecture/92). Die Bündel entstehen aus den Sessions-Daten, nicht im
 * Zusammenbau; `app/compose.ts` reicht sie an die Routen und an die Rückfrage beim Beenden.
 */
import type { AbsolutePath } from '../../shared/brands'
import { setTimeout as pause } from 'node:timers/promises'
import type { AgentWorktree } from '../../shared/git/worktree-agent'
import { worktreeRootOf } from '../../shared/git/worktrees'
import { pathPlatformFor } from '../../shared/path-containment'
import type { ScopeOf } from '../page/connection-scope'
import type { ClaudeCli } from '../ports/claude-cli'
import type { ClaudeData } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { DialogHost } from '../ports/host-dialog'
import type { HostPlatform } from '../ports/host-platform'
import type { StopDependencies, StopFromWindowDependencies } from '../quit'
import type { RenameDependencies } from '../rename'
import type { Terminals } from '../terminal'
import type { ArchiveDependencies } from './archive'
import type { Sessions } from './sessions'
import type { ResumeDependencies } from './resume'

/** Was die Aktionen außer den Sessions-Daten brauchen. Kommt aus dem Zusammenbau. */
interface ActionSources {
  platform: Pick<HostPlatform, 'id'>
  cli: ClaudeCli
  data: Pick<ClaudeData, 'renameSession' | 'archiveSession'>
  files: Pick<EnvironmentFiles, 'folderAt'>
  /** Meldungen ohne Fenster beim Beenden aus dem Fenster. */
  dialog: Pick<DialogHost, 'message'>
  scopeOf: ScopeOf
  /** Der Zugang zu den Sessions (`terminal/terminals.ts`). */
  terminals: Terminals
  /** Die Worktrees der Umgebungen: Fortsetzen im Worktree mit seinen Variablen (worktree-management/07). */
  worktrees: {
    reserveWorktreeShell: ResumeDependencies['reserveWorktreeShell']
    rootsOf(environmentPath: string): readonly string[]
    agentWorktreeOf(environmentPath: string, worktreePath: string): Promise<AgentWorktree>
  }
  /** Vor dem Wecken einer Session: das Token ihres Studio-Werkzeugs tauschen (design-studio/24). */
  wake?: ResumeDependencies['wake']
  /** Direkter PTY-Anbieter für Sessions ohne Hintergrund-Attach. */
  directTerminalOf?: ResumeDependencies['directTerminalOf']
}

/**
 * Der Worktree der Umgebung, in dem `cwd` liegt, auch in einem Unterordner
 * (bei verschachtelten der innerste); `undefined` im Hauptordner. Scheitert die
 * Auskunft, geht das Fortsetzen ohne die Variablen weiter, statt zu scheitern.
 */
export function worktreeOfCwd({ platform, worktrees }: Pick<ActionSources, 'platform' | 'worktrees'>) {
  return async (environmentPath: string, cwd: string): Promise<AgentWorktree | undefined> => {
    // Dieselbe Regel wie die Liste der Sessions (`session-list.ts`).
    const root = worktreeRootOf(cwd, worktrees.rootsOf(environmentPath), pathPlatformFor(platform.id))
    if (root === undefined) return undefined
    return worktrees.agentWorktreeOf(environmentPath, root).catch(() => undefined)
  }
}

/** Die Bündel je Aktion, wie die Routen der Sessions sie nehmen (`ipc/routes/sessions.ts`). */
interface SessionActions {
  resume: ResumeDependencies
  stop: StopFromWindowDependencies
  rename: RenameDependencies
  archive: ArchiveDependencies
}

export function sessionActions(sessions: Sessions, sources: ActionSources): SessionActions {
  const { platform, cli, data, files, dialog, scopeOf, terminals } = sources
  const { continuationOf, listedAfresh, invalidateSessionMetadata } = sessions
  const sessionsOf = (path: AbsolutePath) => sessions.environmentSessions(path, { fresh: true })

  const stop: StopDependencies = {
    stopTerminal: (...args) => sessionControl.stop('terminal', ...args),
    stopping: sessions.sessionRegister?.reports.stopping,
    platform,
    cli,
    listedNow: sessions.listedNow,
    listedAfresh,
    continuationOf,
    pushNow: sessions.pushNow,
    forgetLocation: sessions.forgetLocation,
    schedulePush: sessions.schedulePush,
    terminals
  }

  return {
    resume: {
      service: sessions.sessionRegister,
      cli,
      files,
      whereabouts: sessions.whereabouts,
      cwdInEnvironment: sessions.cwdInEnvironment,
      inRemovedWorktree: sessions.inRemovedWorktree,
      reserveWorktreeShell: sources.worktrees.reserveWorktreeShell,
      sessionIdOf: sessions.sessionIdOfAttachId,
      holdStarting(attachId, sessionId) {
        // Beide Wege des Fortsetzens melden hier den Prozess, den Minimap gerade startet (ADR 0048).
        terminals.noteStarted(attachId)
        sessions.holdStarting(attachId, sessionId)
      },
      continuationOf,
      worktreeOf: worktreeOfCwd(sources),
      terminals,
      wake: sources.wake,
      directTerminalOf: sources.directTerminalOf
    },
    stop: { ...stop, dialog, scopeOf },
    rename: {
      sessionsOf,
      listedAfresh,
      continuationOf,
      isChanging: terminals.isChanging,
      terminalOf: terminals.terminalForInput,
      beginRename: terminals.beginRename,
      endRename: terminals.endRename,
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
