/** Der Worktree einer Idee (remote-control/20) an echtem Git: vom Hauptbranch, ohne den Hauptordner zu berühren. */
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { createWorktree, worktreeForm } from '@src/main/git/new-worktree'
import { fakeWorktreeFiles } from '@tests/fakes/worktree-files'
import { realGitRepo } from './real-git'

const feature = 'csv-export-1a2b'

/** Ein Projekt ohne Skills; im Hauptordner ist ein anderer Branch ausgecheckt, mit offener Änderung. */
async function setup() {
  const { repo, cli, git } = await realGitRepo()
  const commit = (message: string) =>
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-qam', message)
  await writeFile(join(repo, 'README.md'), 'Anfang')
  await git('add', '.')
  await commit('Anfang')
  const start = (await git('rev-parse', 'main')).trim()
  await git('checkout', '-qb', 'nebenbei')
  await writeFile(join(repo, 'README.md'), 'Nebenbei')
  await commit('Nebenbei')
  await writeFile(join(repo, 'README.md'), 'Offen')
  const state = async () => [
    await git('status', '--porcelain=v2', '--branch'),
    await readFile(join(repo, 'README.md'), 'utf8')
  ]
  const platform = repo.startsWith('/') ? ('posix' as const) : ('win32' as const)
  const sources = { cli, files: fakeWorktreeFiles('all'), platform, log: { error: vi.fn() } }
  async function create() {
    const { base, names, short } = await worktreeForm(repo, { feature, fromMain: true }, sources)
    if (!base || !names) throw new Error('kein Worktree möglich')
    const request = { kind: 'new' as const, base, feature, short, expected: names }
    return createWorktree(repo, request, sources, { remember: vi.fn() })
  }
  return { git, start, state, create }
}

it('beginnt beim Hauptbranch und lässt den Hauptordner, wie er ist', async () => {
  const { git, start, state, create } = await setup()
  const before = await state()
  const created = await create()
  expect(created).toMatchObject({ base: 'main', branch: `minimap/${feature}/feature` })
  if ('reason' in created) throw new Error(created.reason)
  expect((await git('rev-parse', created.branch)).trim()).toBe(start)
  expect(await readFile(join(created.path, 'README.md'), 'utf8')).toBe('Anfang')
  expect(await state()).toEqual(before)
})

it('nimmt den Stand von origin, damit kein eigener Commit mitgeht, der noch nirgends liegt', async () => {
  const { git, start, create } = await setup()
  await git('checkout', '-qf', 'main')
  await git('remote', 'add', 'origin', 'https://example.org/repo.git')
  await git('update-ref', 'refs/remotes/origin/main', start)
  await git('symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main')
  await git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.org',
    'commit',
    '-q',
    '--allow-empty',
    '-m',
    'Eigenes'
  )
  const created = await create()
  expect(created).toMatchObject({ base: 'origin/main' })
  if ('reason' in created) throw new Error(created.reason)
  expect((await git('rev-parse', created.branch)).trim()).toBe(start)
})
