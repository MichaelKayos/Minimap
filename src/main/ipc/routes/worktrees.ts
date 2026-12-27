/**
 * Anfragen des Bereichs Worktrees (erweiterungen/08), die Verwaltung der Worktrees mit den alten Kanälen: „Im
 * Explorer öffnen“ (worktree-management/09), die Ansicht eines Worktrees (16, 34) und die Rückfragen Aufräumen,
 * „Worktree entfernen …“, „Branch löschen …“ und „Eintrag entfernen …“ (11, 17, 18). Gehört zur Kern-Erweiterung
 * Worktrees; Anlegen, Vorbereiten und die Liste bleiben im Bereich Git (`plugins/git/routes/git.ts`).
 */
import { worktrees as area } from '../../../shared/contract/worktrees'
import type { GitWorktrees } from '../../ports/git'
import type { Disposable } from '../../ports/disposable'
import type { ShellHost } from '../../ports/host-shell'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'

/** Was die Anfragen der Verwaltung brauchen. */
export interface WorktreeManagementParts {
  worktrees: Pick<
    GitWorktrees,
    | 'rootsOf'
    | 'commitContent'
    | 'cleanUpPreview'
    | 'cleanUp'
    | 'removeWorktree'
    | 'deleteKeptBranch'
    | 'removeEntriesPreview'
    | 'removeEntries'
  >
  registry: Pick<WindowRegistry, 'environmentOf'>
  shell: Pick<ShellHost, 'openPath'>
  /** Was einen Worktree hält, mit einer laufenden Vorbereitung (`worktreeHolds`, worktree-management/18, 20). */
  held: Parameters<GitWorktrees['cleanUp']>[2] & Parameters<GitWorktrees['removeWorktree']>[2]
}

export function routeWorktrees(
  router: AppRouter,
  { worktrees, registry, shell, held }: WorktreeManagementParts
): Disposable {
  return router.area(area, {
    // Nur der Hauptordner und die Worktrees, die das Fenster kennt: kein beliebiger Pfad aus der Seite.
    openFolder: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment || (path !== environment.path && !worktrees.rootsOf(environment.path).includes(path)))
        return { ok: false, reason: 'unknown' }
      return (await shell.openPath(path)) === null ? { ok: true } : { ok: false, reason: 'failed' }
    },
    worktreeCommit: async ({ worktree, hash }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.commitContent(environment.path, worktree, hash) : { ok: false, reason: 'unknown' }
    },
    cleanUpPreview: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.cleanUpPreview(environment.path, path) : { ok: false, reason: 'unknown' }
    },
    cleanUp: async ({ path, end }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'unknown' }
      return worktrees.cleanUp(environment.path, path, held, end)
    },
    removeWorktree: async ({ path, end }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'unknown' }
      return worktrees.removeWorktree(environment.path, path, held, end)
    },
    deleteKeptBranch: async ({ branch }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.deleteKeptBranch(environment.path, branch) : { ok: false, reason: 'unknown' }
    },
    removeEntriesPreview: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.removeEntriesPreview(environment.path) : { ok: false, reason: 'unknown' }
    },
    removeEntries: async ({ paths }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.removeEntries(environment.path, paths) : { ok: false, reason: 'unknown' }
    }
  })
}
