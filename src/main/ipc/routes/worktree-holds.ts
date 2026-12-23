/**
 * Was einen Worktree hält und wie Minimap eine freie Session darin beendet (worktree-management/18, 20): für
 * „Vorbereiten“ und Verwerfen im Bereich Git und für Aufräumen und Entfernen der Kern-Erweiterung Worktrees
 * (erweiterungen/08). Aufräumen, Entfernen und Verwerfen warten auch auf eine laufende Vorbereitung, wie auf einen
 * Start (`held`); „Vorbereiten“ selbst nicht (`activity`).
 */
import type { SessionId } from '../../../shared/brands'
import type { PrepareAgain } from '../../ports/git'
import { stopIfFree, type StopDependencies } from '../../quit'
import type { Sessions } from '../../sessions'
import type { Terminals } from '../../terminal'

interface WorktreeHoldParts {
  /** „Vorbereiten“ aus der Gruppe `worktrees` des Ports `Git` (architecture/134). */
  prepareAgain: PrepareAgain
  sessions: Pick<Sessions, 'environmentSessions'>
  terminals: Pick<Terminals, 'isStartingIn' | 'isResuming' | 'shellFolders'>
  /** Das Beenden einer Session, wie „Beenden“ es nutzt: Aufräumen beendet damit freie Sessions (Q38). */
  stop: StopDependencies
}

/** „Vorbereiten“ (worktree-management/20) mit dem, was Worktrees hält; einmal je Zusammenbau der Routen. */
export function worktreeHoldChecks({ prepareAgain, sessions, terminals, stop }: WorktreeHoldParts) {
  const activity = { sessions, terminals, end: (sessionId: SessionId) => stopIfFree(stop, sessionId) }
  const held = {
    ...activity,
    terminals: {
      ...terminals,
      isStartingIn: (folder: string) => terminals.isStartingIn(folder) || prepareAgain.isPreparing(folder)
    }
  }
  return { activity, prepareAgain, held }
}

export type WorktreeHoldChecks = ReturnType<typeof worktreeHoldChecks>
