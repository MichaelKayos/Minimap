/**
 * Die verknüpften Worktrees für `git.*` (architecture/131): aus dem, was der Beobachter der Worktrees meldet, mit dem
 * Namen unter `.git/worktrees/` als Kennung, nie dem Pfad.
 */
import { describe, expect, it, vi } from 'vitest'
import { followLinkedCheckouts } from '@src/main/ipc/plugins/git/worktree-checkouts'
import type { GitFiles } from '@src/main/ports/git-files'
import type { CheckoutFacts } from '@src/shared/git/checkout-facts'
import type { WorktreeView } from '@src/shared/git/worktrees'

const A = 'a'.repeat(40)

/** Jeder Worktree hat eine Datei `.git` mit `gitdir:` auf `/repo/.git/worktrees/<name>`. */
const files: GitFiles = {
  kind: async (entry) => (/[\\/]wt[\\/][^\\/]+[\\/]\.git$/.test(entry) ? 'file' : undefined),
  readText: async (entry) => {
    const name = /[\\/]wt[\\/]([^\\/]+)[\\/]\.git$/.exec(entry)?.[1]
    return name ? `gitdir: /repo/.git/worktrees/${name}\n` : undefined
  }
}

const view = (name: string, change: Partial<WorktreeView> = {}): WorktreeView => ({
  path: `/wt/${name}`,
  branch: `minimap/${name}`,
  base: 'main',
  owner: { kind: 'none' },
  state: { kind: 'clean' },
  since: 0,
  head: A,
  ...change
})

function setUp(views: WorktreeView[] | undefined) {
  let listener: ((environmentPath: string) => void) | undefined
  const dispose = vi.fn()
  const worktrees = {
    viewsOf: () => views ?? [],
    hasViews: () => views !== undefined,
    onViewsChanged: (next: (environmentPath: string) => void) => {
      listener = next
      return { dispose }
    }
  }
  const linked = vi.fn<(environment: string, checkouts: readonly CheckoutFacts[] | undefined) => void>()
  const follow = followLinkedCheckouts(worktrees as never, files, { linked })
  return { linked, dispose, follow, changed: (path = '/repo') => listener?.(path) }
}

describe('followLinkedCheckouts', () => {
  it('meldet je Worktree Name, Branch und Commit', async () => {
    const { linked, changed } = setUp([
      view('board'),
      view('lose', { branch: null }),
      view('weg', { state: { kind: 'missing' } })
    ])
    changed()
    await vi.waitFor(() => expect(linked).toHaveBeenCalled())
    expect(linked).toHaveBeenCalledWith('/repo', [
      { checkout: 'board', branch: 'minimap/board', head: A },
      { checkout: 'lose', branch: '', head: A }
    ])
  })

  it('ohne Beobachter der Umgebung: vergessen', async () => {
    const { linked, changed } = setUp(undefined)
    changed()
    await vi.waitFor(() => expect(linked).toHaveBeenCalledWith('/repo', undefined))
  })

  it('ein Ordner ohne Namen unter .git/worktrees zählt nicht', async () => {
    const { linked, changed } = setUp([view('board', { path: '/anderswo' })])
    changed()
    await vi.waitFor(() => expect(linked).toHaveBeenCalledWith('/repo', []))
  })

  it('nach dem Abbau hört sie nicht mehr zu und meldet nichts', async () => {
    const { linked, dispose, follow, changed } = setUp([view('board')])
    follow.dispose()
    changed()
    await new Promise((done) => setTimeout(done, 10))
    expect(dispose).toHaveBeenCalled()
    expect(linked).not.toHaveBeenCalled()
  })
})
