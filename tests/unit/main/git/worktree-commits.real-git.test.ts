import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createWorktreeReads } from '@src/main/git/worktree-reads'
import { fakeWorktreeFiles } from '@tests/fakes/worktree-files'
import { realGitRepo } from './real-git'

/** Ein Worktree auf einem Branch ohne gemeinsame Geschichte mit `main`: Wurzel, Umbenennung, Merge; der neueste Commit zuerst. */
async function setup() {
  const { repo, cli, git } = await realGitRepo()
  const path = `${repo}-wt`
  await git('config', 'user.name', 'Test')
  await git('config', 'user.email', 'test@example.org')
  await git('config', 'core.autocrlf', 'false')
  await git('commit', '--allow-empty', '-m', 'Anfang')
  const commit = async (files: Record<string, string>, message: string) => {
    for (const [name, text] of Object.entries(files)) await writeFile(join(repo, name), text)
    await git('add', '-A')
    await git('commit', '-m', message)
  }
  await git('checkout', '--orphan', 'eigen')
  await commit({ 'a.txt': 'eins\n', 'plan ü[1].txt': 'zwei\ndrei\nvier\n' }, 'Wurzel\n\nWarum')
  await git('checkout', '-b', 'seite')
  await commit({ 'b.txt': 'Seite\n' }, 'Seite')
  await git('checkout', 'eigen')
  await git('mv', 'plan ü[1].txt', 'karte ü[1].txt')
  await commit({ 'karte ü[1].txt': 'zwei\ndrei\nvier\nfünf\n' }, 'Umbenannt')
  await git('merge', '--no-ff', '--no-commit', 'seite')
  await commit({ 'b.txt': 'Seite\nim Merge\n' }, 'Merge')
  await git('checkout', 'main')
  await git('worktree', 'add', path, 'eigen')
  // Was der Nutzer für `git log` und `git show` einstellt, ändert an der Ansicht nichts.
  await git('config', 'log.showRoot', 'false')
  await git('config', 'log.diffMerges', 'cc')
  const sources = {
    cli,
    files: fakeWorktreeFiles('all'),
    platform: repo.startsWith('/') ? 'posix' : 'win32',
    log: { error: vi.fn() }
  } as const
  const reads = createWorktreeReads(sources, { recall: () => ({ owner: { kind: 'none' } }) } as never)
  const details = await reads.details(repo, path)
  const hashes = Object.fromEntries(
    (details.ok && details.commits ? details.commits : []).map((one) => [one.subject, one.hash])
  )
  return {
    content: (subject: string) => reads.commitContent(repo, path, hashes[subject]!),
    diff: (subject: string, file: string) =>
      reads.diff(repo, { worktree: path, comparison: { kind: 'commit', hash: hashes[subject]! }, path: file })
  }
}

describe('Commits aufklappen mit echtem Git (worktree-management/34)', () => {
  it('der erste Commit ohne Eltern, eine Umbenennung und ein Merge gegen den ersten Elter', async () => {
    const { content, diff } = await setup()
    expect(await content('Wurzel')).toEqual({
      ok: true,
      body: 'Warum',
      fileCount: 2,
      files: [
        { path: 'a.txt', from: null, change: 'added', added: 1, deleted: 0 },
        { path: 'plan ü[1].txt', from: null, change: 'added', added: 3, deleted: 0 }
      ]
    })
    expect(await diff('Wurzel', 'plan ü[1].txt')).toMatchObject({
      ok: true,
      change: 'added',
      patch: expect.stringContaining('@@ -0,0 +1,3 @@\n+zwei\n+drei\n+vier\n')
    })

    const renamed = { from: 'plan ü[1].txt', change: 'renamed' }
    expect(await content('Umbenannt')).toMatchObject({ fileCount: 1, files: [{ path: 'karte ü[1].txt', ...renamed }] })
    expect(await diff('Umbenannt', 'karte ü[1].txt')).toMatchObject({
      ...renamed,
      patch: expect.stringMatching(/rename from [^]*\n\+fünf\n$/)
    })

    const merged = { change: 'added', from: null }
    expect(await content('Merge')).toMatchObject({
      body: '',
      files: [{ path: 'b.txt', ...merged, added: 2, deleted: 0 }]
    })
    expect(await diff('Merge', 'b.txt')).toMatchObject({
      ...merged,
      patch: expect.stringContaining('@@ -0,0 +1,2 @@\n+Seite\n+im Merge\n')
    })
  }, 60000)
})
