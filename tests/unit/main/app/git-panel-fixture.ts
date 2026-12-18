import { execFile } from 'node:child_process'
import { realpath, mkdtemp, rm, writeFile, chmod, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { vi, type TestContext } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { GitAction } from '@src/shared/git/git-actions'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import { createGitActions, type ActionCaller } from '@src/main/git/git-actions'
import { readWorkingState } from '@src/main/git/git-bar'
import { fakePtyPort } from '@tests/fakes/pty'

export const slow = { timeout: 90000 }

/** Echter Git-Prozess auch für den sichtbaren Befehl, ohne Zugang zum Netz.
 * Nur die Ausgabe und der Exit laufen über den PTY-Ersatz. */
export async function setup({ onTestFinished }: TestContext) {
  const dir = await mkdtemp(path.join(await realpath(tmpdir()), 'git-panel-'))
  const processes: Promise<void>[] = []
  onTestFinished(async () => {
    await Promise.all(processes)
    await rm(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  const cwd = absolutePath(path.join(dir, 'repo'))
  const bare = path.join(dir, 'remote.git')
  await mkdir(cwd)
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
    HOME: dir,
    GIT_CONFIG_GLOBAL: path.join(dir, 'empty'),
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_ALLOW_PROTOCOL: 'file',
    LC_ALL: 'C'
  }
  const git = async (...args: string[]) =>
    (await promisify(execFile)('git', args, { cwd, env, windowsHide: true })).stdout.trim()
  const remote = (...args: string[]) => git('--git-dir=' + bare, ...args)
  await git('init', '-q', '-b', 'main')
  await git('config', 'user.name', 'Git Probe')
  await git('config', 'user.email', 'qa@example.invalid')
  await git('config', 'core.autocrlf', 'false')
  await git('init', '--bare', '-q', '-b', 'main', bare)
  await git('remote', 'add', 'origin', bare)
  const cli = gitCliOn({
    runGit: async (args) =>
      new Promise((resolve) => {
        execFile('git', args, { cwd, env, windowsHide: true }, (error, stdout, stderr) =>
          resolve({ exitCode: error ? Number(error.code) : 0, stdout, stderr })
        )
      })
  })
  const platform = process.platform === 'win32' ? 'win32' : 'posix'
  const pty = fakePtyPort()
  const spawn = pty.port.spawn.bind(pty.port)
  pty.port.spawn = (request) => {
    const handle = spawn(request)
    const term = pty.last()
    processes.push(
      new Promise<void>((resolve) => {
        execFile(request.file, request.args, { cwd, env: request.env, windowsHide: true }, (error, stdout, stderr) => {
          term.output(stdout + stderr)
          term.exit({ code: error ? Number(error.code) : 0 })
          resolve()
        })
      })
    )
    return handle
  }
  const sources = {
    platform: platform as 'win32' | 'posix',
    files: { ...nodeGitFiles },
    cli,
    readText: async () => undefined
  }
  const actions = createGitActions({
    platform,
    files: sources.files,
    cli,
    visible: { pty: pty.port, gitTerminal: async () => ({ file: 'git', name: 'git', args: [], env }) },
    refresh: vi.fn()
  })
  const confirm = vi.fn<NonNullable<ActionCaller['confirm']>>().mockResolvedValue(false)
  const run = (action: GitAction) =>
    actions.run(cwd, action, { page: 1, requestId: 1, confirm, output: vi.fn(), prompt: vi.fn() })
  async function review() {
    const result = await readWorkingState(cwd, { platform, files: nodeGitFiles, cli, readText: async () => undefined })
    if (!result.ok || !result.review) throw Error('Stand fehlt')
    return result.review
  }
  const stage = async (content = 'A') => {
    await writeFile(path.join(cwd, 'a'), content + '\n')
    await git('add', 'a')
    return review()
  }
  async function start() {
    await stage()
    await git('commit', '-qm', 'Basis')
    return git('rev-parse', 'HEAD')
  }
  const hook = async (file: string, script: string) => {
    const target = path.join(file === 'pre-receive' ? bare : path.join(cwd, '.git'), 'hooks', file)
    await writeFile(target, '#!/bin/sh\n' + script + '\n')
    await chmod(target, 0o755)
    return target
  }
  return { actions, sources, git, remote, cwd, bare, run, confirm, pty, stage, review, start, hook, dir }
}
