import { expect, it, vi } from 'vitest'
import history from '@fixtures/git/history.json'
import table from '@fixtures/git/worktree-details.json'
import lineTable from '@fixtures/git/diff-lines.json'
import { createWorktreeReads } from '@src/main/git/worktree-reads'
import type { GitRun } from '@src/main/ports/git-cli'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'

// Die automatische Review liest Liste und Diffs aus ihrem eigenen Stand (verified-delivery/09).

const KARTE = '/repo.worktrees/karte'
const [files] = table.changedFiles
const [message] = history.messages

function setup() {
  let status = gitOutput(table.uncommitted[0]!.output)
  const cli = fakeGitCli({
    listWorktrees: (repo) =>
      gitOutput(
        `worktree ${repo}\nHEAD ${'d'.repeat(40)}\nbranch refs/heads/main\n\n` +
          `worktree ${KARTE}\nHEAD ${'f'.repeat(40)}\nbranch refs/heads/karte\n\n`
      ),
    status: () => status,
    commitLog: gitOutput(`${'b'.repeat(40)}\0Ada Lovelace\x001796904000\0Karte\0`),
    changedFiles: files!.run as GitRun,
    countCommits: gitOutput('1\n'),
    commitMessage: message!.run as GitRun,
    openPatch: gitOutput(lineTable.patches[0]!.patch)
  })
  const memory = { recall: () => ({ owner: { kind: 'none' as const } }), isOwn: () => true }
  const sources = {
    cli,
    files: fakeWorktreeFiles(['/repo', KARTE]),
    platform: 'posix' as const,
    log: { error: vi.fn() }
  }
  const reads = createWorktreeReads(sources, memory as never, () => [KARTE])
  return { reads, change: (next: GitRun) => (status = next) }
}

it('behält den Stand der Review, auch wenn die Ansicht dazwischen neu liest', async () => {
  const { reads, change } = setup()
  const review = await reads.reviewRead('/repo', KARTE)
  expect(review.details.ok).toBe(true)
  const open = review.details.ok ? review.details.uncommitted?.find((entry) => entry.change === 'deleted') : undefined
  expect(open).toBeDefined()
  const request = { path: KARTE, source: 'open', file: open!.path } as const
  change(gitOutput(''))
  await reads.details('/repo', KARTE)
  expect(await reads.reviewDiff('/repo', request)).toHaveProperty('reason')
  expect(await review.diff(request)).toHaveProperty('hunks')
})

it('ändert weder den Stand noch die Commit-Liste der Ansicht', async () => {
  const { reads } = setup()
  await reads.reviewRead('/repo', KARTE)
  expect(await reads.reviewDiff('/repo', { path: KARTE, source: 'open', file: 'alt.txt' })).toEqual({
    reason: 'unknown-worktree'
  })
})

it('liest nur Worktrees, die ein Fenster kennt, und nur den eigenen', async () => {
  const { reads } = setup()
  const review = await reads.reviewRead('/repo', '/repo.worktrees/fremd')
  expect(await review.diff({ path: '/repo.worktrees/fremd', source: 'open', file: 'a.ts' })).toEqual({
    reason: 'unknown-worktree'
  })
  const own = await reads.reviewRead('/repo', KARTE)
  expect(await own.diff({ path: '/repo', source: 'open', file: 'a.ts' })).toEqual({ reason: 'unknown-worktree' })
})
