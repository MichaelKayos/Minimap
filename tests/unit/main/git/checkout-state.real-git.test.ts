/**
 * `api.git.state` gegen ein echtes Repository (architecture/132): Hauptordner und verknüpfter Worktree mit derselben
 * Kennung, die `git.*` und `worktrees.*` nennen, ein neues Repository ohne Commit, ein laufender Merge.
 */
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { checkoutIdOfWorktree } from '@src/main/git/checkout-ids'
import { readCheckoutState } from '@src/main/git/checkout-state'
import { realGitRepo } from './real-git'

describe('readCheckoutState mit echtem Git', () => {
  it('Hauptordner, Worktree und Konflikt mit den Wörtern von git.*', { timeout: 60_000 }, async () => {
    const { repo, cli, git, gitMay } = await realGitRepo()
    const sources = { cli, files: nodeGitFiles }
    expect(await readCheckoutState(repo, undefined, sources)).toEqual({
      value: { checkout: '', branch: 'main', head: null, status: 'clean', upstream: 'none' }
    })

    await git('config', 'user.email', 'test@example.invalid')
    await git('config', 'user.name', 'Test')
    await git('config', 'commit.gpgsign', 'false')
    await writeFile(join(repo, 'a.txt'), '1\n')
    await git('add', 'a.txt')
    await git('commit', '-m', 'eins')
    const head = (await git('rev-parse', 'HEAD')).trim()
    const folder = `${repo}-wt`
    await git('worktree', 'add', '-b', 'minimap/wt', folder)
    const checkout = await checkoutIdOfWorktree(repo, folder, nodeGitFiles)
    expect(checkout).toBe('repo-wt')

    await writeFile(join(folder, 'b.txt'), 'neu\n')
    expect(await readCheckoutState(repo, checkout, sources)).toEqual({
      value: { checkout: 'repo-wt', branch: 'minimap/wt', head, status: 'changes', upstream: 'none' }
    })
    // Aus dem Worktree heraus: ohne Kennung er selbst, `''` der Hauptordner.
    expect(await readCheckoutState(folder, undefined, sources)).toMatchObject({ value: { checkout: 'repo-wt' } })
    expect(await readCheckoutState(folder, '', sources)).toMatchObject({ value: { checkout: '', branch: 'main' } })
    expect(await readCheckoutState(repo, 'gibt-es-nicht', sources)).toEqual({ reason: 'unknown-checkout' })

    await git('switch', '-c', 'other')
    await writeFile(join(repo, 'a.txt'), '2\n')
    await git('commit', '-am', 'zwei')
    await git('switch', 'main')
    await writeFile(join(repo, 'a.txt'), '3\n')
    await git('commit', '-am', 'drei')
    await gitMay('merge', 'other')
    expect(await readCheckoutState(repo, undefined, sources)).toMatchObject({
      value: { checkout: '', branch: 'main', status: 'conflict' }
    })
  })
})
