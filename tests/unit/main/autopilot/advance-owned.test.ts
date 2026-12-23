import { writeFile, rm } from 'node:fs/promises'
import { expect, it, vi } from 'vitest'
import { advanceOwned } from '@src/main/git/advance-owned'
import { realGitRepo } from '../git/real-git'
import { worktreeOf } from './watcher-world'

it('spult nur saubere eigene Worktrees auf den passenden Remote-Branch vor', async () => {
  const { git, cli, repo } = await realGitRepo()
  const commit = ['-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '--allow-empty', '-m', 'Test']
  await git(...commit)
  const branch = 'minimap/f/01-t'
  const tree = { ...worktreeOf('01'), path: repo + '/../tree' }
  await git('worktree', 'add', '-b', branch, '../tree')
  await git('clone', '-b', branch, '.', '../peer')
  await git('remote', 'add', 'team', '../peer')
  const head = () => git('-C', '../tree', 'rev-parse', 'HEAD')
  const before = await head()
  await git('-C', '../peer', ...commit)
  await git('fetch', 'team')
  const advanced = vi.fn()
  const advance = () => advanceOwned(cli, 'team', [tree], [], 'posix', () => true, advanced)
  await advance()
  expect(await head()).toEqual(before)
  tree.automaticBranch = branch
  await writeFile(tree.path + '/ungespeichert', 'Text')
  expect((await advance()).get(tree.path)).toBe('dirty')
  expect((await advanceOwned(cli, 'unbekannt', [tree], [], 'posix')).get(tree.path)).toBe('dirty')
  expect(await head()).toEqual(before)
  await rm(tree.path + '/ungespeichert')
  expect((await advance()).size).toBe(0)
  expect(await head()).not.toBe(before)
  expect(advanced).toHaveBeenCalledOnce()
  await git('-C', '../peer', ...commit)
  await git('fetch', 'team')
  await git('-C', '../tree', ...commit, '-m', 'lokal')
  const local = await head()
  expect((await advance()).get(tree.path)).toBe('diverged')
  expect(await head()).toBe(local)
}, 90000)
