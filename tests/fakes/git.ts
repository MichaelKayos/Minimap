/**
 * Ersatz für den Port `Git` (architecture/134): Antworten aus einer Lage (`GitScene` der Konformitätssuite
 * `tests/git/conformance.ts`) statt `git`. Ohne Angabe fehlt ein Wert (`missing`, wie ohne `git`). Die Worktrees
 * sind leer: keine Liste, kein Worktree eines Tickets, jede Änderung `unknown`.
 */
import type { Git, GitResult, GitWorktrees } from '../../src/main/ports/git'
import type { GitScene } from '../git/conformance'

const missing = { reason: 'missing' } as const
const exit = { reason: 'exit' } as const
const unknown = { ok: false, reason: 'unknown' } as const

/** Ein Wert der Lage als Ergebnis: `undefined` fehlt, `null` endet mit einem anderen Code. */
const answer = <T>(value: T | null | undefined): GitResult<T> =>
  value === undefined ? missing : value === null ? exit : { value }

/** Leere Worktrees: nichts gelistet, nichts angelegt. */
function emptyWorktrees(): GitWorktrees {
  return {
    rootsOf: () => [],
    adopt: () => undefined,
    removedOf: () => [],
    reserveShellFolder: () => undefined,
    reserveWorktreeShell: async () => undefined,
    linkedFolders: async () => [],
    sessionsChanged: () => undefined,
    noteUsed: () => undefined,
    viewsOf: () => [],
    hasViews: () => false,
    onViewsChanged: () => ({ dispose: () => undefined }),
    create: async () => ({ reason: 'git-unavailable' }) as never,
    locationFolderOf: () => undefined,
    form: async () => ({ kind: 'unavailable' }) as never,
    agentWorktreeOf: async () => ({}) as never,
    ticketWorktree: async () => ({ reason: 'git-unavailable' }),
    details: async () => unknown,
    commitContent: async () => unknown,
    cleanUpPreview: async () => unknown,
    cleanUpAutomatic: async () => false,
    cleanUp: async () => unknown,
    removeWorktree: async () => unknown,
    deleteKeptBranch: async () => unknown,
    removeEntriesPreview: async () => unknown,
    removeEntries: async () => unknown,
    markPrepared: () => undefined,
    isPrepared: () => false,
    prepare: async () => ({ ok: false, reason: 'failed' }) as never,
    expectsSetup: async () => false,
    needsApproval: async () => false,
    prepareAgain: {
      isPreparing: () => false,
      held: async () => false,
      run: async () => ({ ok: false, reason: 'unknown' })
    }
  }
}

export function fakeGit(scene: GitScene = {}): Git {
  const installed = scene.installed !== false
  const on = <T>(value: T | null | undefined): GitResult<T> => (installed ? answer(value) : missing)
  const conflict = scene.conflict === undefined ? undefined : scene.conflict ? null : ''
  const changed = scene.changed
  return {
    worktrees: emptyWorktrees(),
    checkout: {
      status: async () => ({ reason: 'unreadable' }),
      settled: async () => ({ reason: 'not-a-repository' }),
      state: async () => (installed ? { reason: 'not-a-repository' } : { reason: 'no-git' }),
      idOfWorktree: async () => ({ reason: 'unknown-checkout' })
    },
    review: {
      head: async () => ({ reason: 'unavailable' }),
      accepted: async () => ({ value: [] }),
      read: async () => ({ details: unknown, diff: async () => ({ reason: 'unknown-worktree' }) }),
      diff: async () => ({ reason: 'unknown-worktree' }),
      text: async () => ({ reason: 'unknown-worktree' })
    },
    workflow: {
      safe: async () => on(scene.safe),
      head: async () =>
        !installed || scene.head === undefined
          ? missing
          : scene.head === null
            ? { reason: 'no-commit' }
            : { value: scene.head + '\n' },
      currentBranch: async () =>
        on(scene.branch === undefined || scene.branch === null ? scene.branch : scene.branch + '\n'),
      tip: async () => on(scene.head && scene.head + '\n'),
      remoteTip: async () => missing,
      fetchBranch: async () => missing,
      advanceBranch: async () => missing,
      fastForward: async () => missing,
      index: async () => missing,
      commit: async () => missing,
      merge: async () => on(conflict),
      rebase: async () => on(conflict),
      isMerged: async () => on(scene.merged),
      changedFiles: async () =>
        !installed || changed === undefined
          ? missing
          : changed === 'garbage'
            ? { reason: 'unreadable' }
            : { value: changed.map((path) => ({ path, change: 'added', added: 1, removed: 0 })) as never },
      status: async () => missing,
      listWorktrees: async () => missing,
      listIgnored: async () => missing
    },
    nativeFolders: {
      list: async () => ({ value: [] }),
      claim: async () => ({ reason: 'unavailable' }) as never,
      claimWriter: async () => ({ reason: 'unavailable' }) as never
    },
    inbox: {
      trackedInbox: async () => on(scene.tracked?.map((path) => path + '\0').join('')),
      listWorktrees: async () => missing
    }
  }
}
