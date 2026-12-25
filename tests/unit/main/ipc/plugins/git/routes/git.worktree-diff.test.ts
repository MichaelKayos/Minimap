import { workflowStores } from '@tests/fakes/workflow-profile'
import { expect, it, vi } from 'vitest'
import { createBranchWatch, createCheckoutWatch } from '@src/main/git'
import { routeGit } from '@src/main/ipc/plugins/git/routes/git'
import { routeWorktrees } from '@src/main/ipc/routes/worktrees'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { git } from '@src/shared/contract/git'
import { worktrees } from '@src/shared/contract/worktrees'
import type { WorktreeDiffTarget } from '@src/shared/git/worktree-diff'
import { fakeGitCli } from '@tests/fakes/git-cli'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'

type RouteGit = Parameters<typeof routeGit>

/** Die Route mit einer Umgebung je Fenster (oder keiner); `diff` und `commitContent` antworten für den Hauptprozess. */
function setup(environment: string | undefined) {
  const diff = vi.fn(async () => ({ ok: false as const, reason: 'unlisted' as const }))
  const commitContent = vi.fn(async () => ({ ok: true as const, body: 'Warum', files: [], fileCount: 0 }))
  const scopes = createConnectionScopes(vi.fn())
  const registry = { environmentOf: () => environment && { name: 'repo', path: absolutePath(environment) } }
  const announceNextLook = vi.fn()
  const checkouts = { ...createCheckoutWatch(), announceNextLook: vi.fn() }
  const route = routeHarness<Page>((router) => {
    // Die Commits der Ansicht meldet die Erweiterung Worktrees an (erweiterungen/08).
    routeWorktrees(router, {
      worktrees: { commitContent } as never,
      registry: registry as never,
      shell: { openPath: async () => null },
      held: {} as never
    })
    routeGit(
      router,
      { kind: async () => undefined, readText: async () => undefined } as unknown as RouteGit[1],
      fakeGitCli(),
      registry as unknown as RouteGit[3],
      scopes.scopeOf,
      createBranchWatch(checkouts),
      checkouts,
      {
        reviewProfile: workflowStores().reviewProfile,
        worktrees: { diff, commitContent, announceNextLook },
        // Vorbereiten und Verwerfen kommen hier nicht vor.
        holds: {}
      } as unknown as RouteGit[7]
    )
  })
  const page = { ...fakePage(1), isClosed: () => false } as unknown as Page
  return {
    diff,
    announced: () => [checkouts.announceNextLook, announceNextLook].map((one) => vi.mocked(one).mock.calls.length),
    commitContent,
    ask: (target: WorktreeDiffTarget) => route.call(git.worktreeDiff, target, page),
    askCommit: (worktree: string, hash: string) => route.call(worktrees.worktreeCommit, { worktree, hash }, page)
  }
}

const target: WorktreeDiffTarget = {
  worktree: '/repo.worktrees/a',
  comparison: { kind: 'branch' },
  path: 'src/a b.ts'
}

it('worktreeDiff fragt für die Umgebung des Fensters, auch den Hauptordner', async () => {
  const { diff, ask } = setup('/repo')
  expect(await ask(target)).toEqual({ ok: false, reason: 'unlisted' })
  const main: WorktreeDiffTarget = { worktree: null, comparison: { kind: 'uncommitted' }, path: 'a.ts' }
  await ask(main)
  expect(diff.mock.calls).toEqual([
    ['/repo', target],
    ['/repo', main]
  ])
})

it('nur eine offene Änderung wünscht sich den nächsten Blick, vom Beobachter ihres Ordners', async () => {
  const { ask, announced } = setup('/repo')
  await ask(target)
  await ask({ ...target, comparison: { kind: 'commit', hash: 'b'.repeat(40) } })
  expect(announced()).toEqual([0, 0])
  await ask({ ...target, comparison: { kind: 'uncommitted' } })
  expect(announced()).toEqual([0, 1])
  await ask({ worktree: null, comparison: { kind: 'uncommitted' }, path: 'a.ts' })
  expect(announced()).toEqual([1, 1])
})

it('ohne Umgebung gibt es keinen Diff', async () => {
  const { diff, ask } = setup(undefined)
  expect(await ask(target)).toEqual({ ok: false, reason: 'unknown' })
  expect(diff).not.toHaveBeenCalled()
})

it('nimmt keinen leeren Pfad und keinen unbekannten Vergleich an', async () => {
  const { diff, ask } = setup('/repo')
  await expect(ask({ ...target, path: '' })).rejects.toThrow()
  await expect(ask({ ...target, comparison: { kind: 'stash' } } as never)).rejects.toThrow()
  await expect(ask({ ...target, comparison: { kind: 'commit' } } as never)).rejects.toThrow()
  expect(diff).not.toHaveBeenCalled()
})

const HASH = 'b'.repeat(40)
const noHash = ['', 'HEAD', 'main', 'b'.repeat(8), 'B'.repeat(40), `${HASH}^`, `${HASH}..main`, `-${HASH}`]

it('ein Commit geht nur mit vollem Hash durch, als Diff und als Inhalt (worktree-management/34)', async () => {
  const { diff, commitContent, ask, askCommit } = setup('/repo')
  for (const hash of noHash) {
    await expect(ask({ ...target, comparison: { kind: 'commit', hash } })).rejects.toThrow()
    await expect(askCommit('/repo.worktrees/a', hash)).rejects.toThrow()
  }
  await expect(askCommit('', HASH)).rejects.toThrow()
  expect(diff).not.toHaveBeenCalled()
  expect(commitContent).not.toHaveBeenCalled()
  const inCommit: WorktreeDiffTarget = { ...target, comparison: { kind: 'commit', hash: HASH } }
  await ask(inCommit)
  expect(diff).toHaveBeenCalledWith('/repo', inCommit)
})

it('worktreeCommit fragt für die Umgebung des Fensters; ohne Umgebung `unknown`', async () => {
  const { commitContent, askCommit } = setup('/repo')
  expect(await askCommit('/repo.worktrees/a', HASH)).toEqual({ ok: true, body: 'Warum', files: [], fileCount: 0 })
  expect(commitContent).toHaveBeenCalledWith('/repo', '/repo.worktrees/a', HASH)
  const none = setup(undefined)
  expect(await none.askCommit('/repo.worktrees/a', HASH)).toEqual({ ok: false, reason: 'unknown' })
  expect(none.commitContent).not.toHaveBeenCalled()
})
