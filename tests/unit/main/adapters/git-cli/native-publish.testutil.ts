import { createGitHubClient } from '@src/main/adapters/github-cli'
import { vi } from 'vitest'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { gitRequest } from '@src/shared/sessions/native-git'
import { nativePublish } from '@src/main/adapters/git-cli/native-publish'

// Gemeinsamer Aufbau der Tests von nativePublish (native-publish.*.test.ts), geteilt für einen kürzeren kritischen Pfad
// (infrastructure/24).

export const sessionId = '027b2e9a-bffc-4d8c-89e2-10665685212b'

export async function repository() {
  const cwd = absolutePath(await mkdtemp(join(tmpdir(), 'git-review-')))
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
    GIT_CONFIG_GLOBAL: join(cwd, 'empty-config'),
    GIT_CONFIG_NOSYSTEM: '1',
    HOME: cwd
  }
  const git = async (args: readonly string[]) => promisify(execFile)('git', args, { cwd, env, windowsHide: true })
  const push = vi.fn()
  const before = vi.fn<(args: readonly string[]) => Promise<void>>(async () => {})
  const lost = vi.fn((_args: readonly string[]) => false)
  const runGit = async (args: readonly string[]) => {
    if (args.includes('push')) {
      push(args)
      return { exitCode: 0, stdout: '', stderr: '' }
    }
    await before(args)
    try {
      const result = await git(args)
      if (lost(args)) return { reason: 'timeout' } as const
      return { ...result, exitCode: 0 }
    } catch {
      return { reason: 'failed' } as const
    }
  }
  const port = nativePublish(
    { runGit },
    createGitHubClient(async () => undefined)
  )
  const status = async () => {
    const state = await port.status(cwd, 'main')
    if ('reason' in state) throw Error(state.reason)
    return state.value
  }
  const act = (version: string, body: object) =>
    port.act(cwd, parse(gitRequest, { sessionId, base: 'main', version, confirmed: true, ...body }))
  await git(['init', '--quiet', '-b', 'main'])
  await git(['config', 'core.autocrlf', 'false'])
  await git(['config', 'user.name', 'Test'])
  await git(['config', 'user.email', 'test@example.invalid'])
  const file = join(cwd, 'name with space.txt')
  await writeFile(file, 'before\n')
  await git(['add', '--', 'name with space.txt'])
  await git(['-c', 'core.hooksPath=', 'commit', '-qm', 'Initial'])
  await git(['switch', '-q', '-c', 'feature/topic'])
  await writeFile(file, 'staged\n')
  await git(['add', '--', 'name with space.txt'])
  await writeFile(file, 'working\n')
  return { cwd, git, status, act, push, file, before, lost, dispose: () => rm(cwd, { recursive: true, force: true }) }
}
