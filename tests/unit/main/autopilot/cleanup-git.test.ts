import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { it, expect, vi } from 'vitest'
import { writeFile, mkdir, symlink, readFile, rm, stat } from 'node:fs/promises'
import { createWorktreeRemoval } from '@src/main/git/worktree-removal'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { realGitRepo } from '../git/real-git'
import { world } from './watcher-world'

it('behält Änderungen und entfernt nach Squash nur den Worktree, nie das Ziel der Junction', async () => {
  const { git, cli, repo } = await realGitRepo()
  const log = { error: vi.fn() }
  const platform = process.platform === 'win32' ? 'win32' : 'posix'
  const memory = createWorktreeMemory(jsonWorktrees(world().appData), log, platform)
  const removal = createWorktreeRemoval(
    { cli, platform, files: nodeGitFiles, log, reserveCleanup: () => ({ dispose: vi.fn() }) },
    memory,
    vi.fn()
  )
  const path = repo + '-wt'
  const branch = 'minimap/f/01-t'
  await git('config', 'user.name', 'Test')
  await git('config', 'user.email', 'test@example.org')
  await writeFile(repo + '/.gitignore', 'node_modules\n')
  await git('add', '.')
  await git('commit', '-m', 'Basis')
  await git('worktree', 'add', '-b', branch, path)
  memory.remember(repo, path, { owner: { kind: 'ticket', feature: 'f', number: '01' }, base: 'main' })
  await writeFile(path + '/a', 'Text')
  await git('-C', path, 'add', 'a')
  await git('-C', path, 'commit', '-m', 'Änderung')
  const head = (await git('-C', path, 'rev-parse', 'HEAD')).trim()
  await git('merge', '--squash', branch)
  await git('commit', '-m', 'Squash')
  const modules = repo + '/node_modules'
  await mkdir(modules)
  await writeFile(modules + '/behalten', 'Original')
  await symlink(modules, path + '/node_modules', 'junction')
  const clean = () =>
    removal.cleanUpAutomatic(
      repo,
      path,
      { branch, head },
      {
        sessions: { environmentSessions: async () => [] },
        terminals: { shellFolders: () => [], isStartingIn: () => false, isResuming: () => false },
        end: async () => 'failed'
      }
    )
  // Selbst ein sauberer, gemergter Worktree gehört ohne Herkunftsnachweis dem Nutzer.
  expect(await clean()).toBe(false)
  memory.remember(repo, path, {
    owner: { kind: 'ticket', feature: 'f', number: '01' },
    base: 'main',
    automaticBranch: branch
  })
  await writeFile(path + '/neu', 'lokal')
  expect(await clean()).toBe(false)
  await rm(path + '/neu')
  expect(await clean()).toBe(true)
  await expect(stat(path)).rejects.toMatchObject({ code: 'ENOENT' })
  expect(await readFile(modules + '/behalten', 'utf8')).toBe('Original')
}, 60000)
