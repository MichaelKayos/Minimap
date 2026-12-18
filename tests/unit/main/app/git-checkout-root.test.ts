import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, it, vi } from 'vitest'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { createGitActions } from '@src/main/git/git-actions'
import { absolutePath } from '@src/shared/brands'
import { fakePtyPort } from '@tests/fakes/pty'

it(
  'P1-D: Mit umgelenktem core.worktree gibt es weder Änderungen noch einen Terminalstart',
  { timeout: 30000 },
  async ({ onTestFinished }) => {
    const temp = await mkdtemp(join(tmpdir(), 'git-arbeitsordner-'))
    onTestFinished(() => rm(temp, { recursive: true, force: true, maxRetries: 5 }))
    const own = absolutePath(join(temp, 'A'))
    const other = join(temp, 'B')
    const env = {
      ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
      GIT_CONFIG_GLOBAL: join(temp, 'empty-config'),
      GIT_CONFIG_NOSYSTEM: '1',
      HOME: temp
    }
    const git = (cwd: string, ...args: string[]) => promisify(execFile)('git', args, { cwd, env, windowsHide: true })
    const cli = gitCliOn({ runGit: async (args, { cwd }) => ({ ...(await git(cwd ?? own, ...args)), exitCode: 0 }) })
    const spawn = vi.fn(() => {
      throw new Error('Unerwarteter Start')
    })
    const actions = createGitActions({
      cli,
      files: nodeGitFiles,
      platform: process.platform === 'win32' ? 'win32' : 'posix',
      visible: {
        pty: { ...fakePtyPort().port, spawn },
        gitTerminal: async () => ({ file: 'git', args: [], env, name: 'git' })
      },
      refresh: vi.fn()
    })
    for (const path of [own, other]) {
      await git(temp, 'init', '--quiet', path)
      await writeFile(join(path, 'x'), path)
    }
    await git(own, 'config', 'core.worktree', other)
    const caller = { page: 1, requestId: 1, output: vi.fn(), prompt: vi.fn() }
    const stage = () => actions.run(own, { kind: 'stage', paths: ['x'] }, caller)
    const result = await stage()
    const visible = await actions.run(own, { kind: 'fetch' }, caller)
    expect((await git(own, 'ls-files')).stdout).toBe('')
    expect((await git(other, 'ls-files')).stdout).toBe('')
    expect(result).toEqual({ ok: false, reason: 'refused' })
    expect(visible).toEqual({ ok: false, reason: 'refused' })
    expect(spawn).not.toHaveBeenCalled()
    await git(own, 'config', '--unset', 'core.worktree')
    expect(await stage()).toEqual({ ok: true })
    expect((await git(own, 'show', ':x')).stdout).toBe(own)
  }
)
