import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { reviewHead } from '@src/main/git/review-head'
import { ticket } from '@tests/unit/builders'

const root = absolutePath('/projekt')
const head = 'a'.repeat(40)
const item = ticket({ path: '.scratch/alpha/issues/02-test.md', worktree: '/tree' })
const open = (path: string, change: 'modified' | 'untracked' = 'modified') => ({
  path,
  from: null,
  change,
  staging: 'unstaged' as const
})
function trees(uncommitted: ReturnType<typeof open>[] | null) {
  const info = { ok: true as const, head, files: [], fileCount: 0, commits: [], ahead: 0, uncommitted }
  return { details: vi.fn(async () => info), ticketWorktree: vi.fn(async () => '/tree') }
}

it('nimmt den Stand trotz Urteil, Belegen und Review-Bug im Worktree als sauber', async () => {
  const artifacts = [
    open(item.path),
    open('.scratch/alpha/issues/assets/', 'untracked'),
    open('.scratch/alpha/issues/03-review-bug.md', 'untracked')
  ]
  expect(await reviewHead(trees(artifacts), root, item)).toBe(head)
})

it('verweigert den Stand bei offenem Code oder unlesbarem Status', async () => {
  expect(await reviewHead(trees([open(item.path), open('src/a.ts')]), root, item)).toBeUndefined()
  expect(await reviewHead(trees(null), root, item)).toBeUndefined()
  expect(await reviewHead(undefined, root, item)).toBeUndefined()
})
