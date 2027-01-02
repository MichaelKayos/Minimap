/**
 * Ob nach dem letzten Fenster oder Client noch Arbeit an die Umgebung gebunden ist (ADR 0073). Es zählen
 * ihre Sessions einschließlich laufender Stopps, ihre Shells, Erweiterungen und Workflow-Aufträge. Unsichere
 * Session-Zustände schützen laufende Arbeit wie beim Halten des Kerns (`held.ts`).
 */
import type { AbsolutePath } from '../../shared/brands'
import { containsPath, type PathPlatform } from '../../shared/path-containment'
import type { Session } from '../../shared/session'
import type { Terminals } from '../terminal'
import { sessionsRun, type SessionParts } from './unclear-sessions'

interface FolderWorkParts extends Pick<SessionParts, 'claudeOn' | 'log'> {
  sessions: Omit<SessionParts['sessions'], 'openWindowSessions'> & {
    environmentSessions(environment: AbsolutePath, options: { fresh: boolean }): Promise<Session[]>
  }
  terminals: SessionParts['terminals'] &
    Pick<Terminals, 'isStopping' | 'isStartingAt' | 'directTerminalsIn' | 'hasShellsIn'>
  nativeSessions: { inFolders: { runningIn(inside: (path: string) => boolean): number } }
  contributions: { running(root: AbsolutePath): number }
  workflowJobs(root: AbsolutePath): number
  pathPlatform: PathPlatform
}

/** Arbeitet in diesem Ordner oder in einem Worktree seiner Umgebung noch etwas? */
export async function worksInFolder(parts: FolderWorkParts, folder: AbsolutePath): Promise<boolean> {
  const { sessions, terminals, nativeSessions, contributions, claudeOn, log } = parts
  let listed: Session[] = []
  const running = await sessionsRun(
    {
      ...{ terminals, claudeOn, log },
      sessions: {
        ...sessions,
        async openWindowSessions(options) {
          listed = await sessions.environmentSessions(folder, options)
          return listed
        }
      },
      environmentOpen: () => true
    },
    true
  )
  if (running) return true
  // Erst nach dem Warten: Inzwischen kann etwas begonnen haben.
  const inside = (path: string): boolean => containsPath(folder, path, parts.pathPlatform)
  return (
    listed.some(({ id }) => terminals.isStopping(id)) ||
    terminals.isStartingAt(inside) ||
    terminals.hasShellsIn(inside) ||
    terminals.directTerminalsIn(inside).length > 0 ||
    nativeSessions.inFolders.runningIn(inside) > 0 ||
    contributions.running(folder) > 0 ||
    parts.workflowJobs(folder) > 0
  )
}
