/** Anfragen der Git-Leiste (git/06, ADR 0022): nur lesend, immer für die Umgebung des Fensters. */
import { gitBar } from '../../../../../shared/contract/git-bar'
import {
  readBranches,
  readCommit,
  readHistory,
  readInspection,
  readComparison,
  readPatch,
  readStashes,
  readStashFiles,
  readSyncInfo,
  readWorkingState,
  type GitBarSources
} from '../../../../git'
import type { Disposable } from '../../../../ports/disposable'
import type { WindowRegistry } from '../../../../ports/window-registry'
import type { AppRouter } from '../../../sender'

const unknown = { ok: false, reason: 'unknown' } as const

export function routeGitBar(
  router: AppRouter,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  sources: GitBarSources
): Disposable {
  const environmentPath = (sender: Parameters<WindowRegistry['environmentOf']>[0]) =>
    registry.environmentOf(sender)?.path
  return router.area(gitBar, {
    compare: async (query, sender) => {
      const path = environmentPath(sender)
      return path ? readComparison(path, query, sources) : unknown
    },
    workingState: async (_input, sender) => {
      const path = environmentPath(sender)
      return path ? readWorkingState(path, sources) : unknown
    },
    inspect: async (query, sender) => {
      const path = environmentPath(sender)
      return path ? readInspection(path, query, sources) : unknown
    },
    history: async ({ count, scope }, sender) => {
      const path = environmentPath(sender)
      return path ? readHistory(path, count, sources, scope) : unknown
    },
    commit: async ({ hash }, sender) => {
      const path = environmentPath(sender)
      return path ? readCommit(path, hash, sources) : unknown
    },
    diff: async (target, sender) => {
      const path = environmentPath(sender)
      return path ? readPatch(path, target, sources) : unknown
    },
    stashes: async (_input, sender) => {
      const path = environmentPath(sender)
      return path ? readStashes(path, sources) : unknown
    },
    stashFiles: async (stash, sender) => {
      const path = environmentPath(sender)
      return path ? readStashFiles(path, stash, sources) : unknown
    },
    syncInfo: async (_input, sender) => {
      const path = environmentPath(sender)
      return path ? readSyncInfo(path, sources) : unknown
    },
    branches: async (_input, sender) => {
      const path = environmentPath(sender)
      return path ? readBranches(path, sources) : unknown
    }
  })
}
