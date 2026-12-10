/**
 * Die Variablen eines Worktrees für die Befehle der Vorbereitung und den
 * Prozess `claude` (Spec Q23). Eine Stelle für beide: Ticket 07 ergänzt hier
 * `MINIMAP_PORT_BASE` (eigener Block von 10 Ports je Worktree). An der
 * Konfiguration von Claude Code ändert das nichts.
 */
import { worktreeName } from './worktrees'

/** Ein Worktree, wie Minimap ihn angelegt hat. */
export interface WorktreeFacts {
  path: string
  branch: string
  base: string
}

export function worktreeEnvironment({ path, branch, base }: WorktreeFacts): Record<string, string> {
  return {
    MINIMAP_WORKTREE: worktreeName(path),
    MINIMAP_WORKTREE_BRANCH: branch,
    MINIMAP_WORKTREE_BASE: base
  }
}
