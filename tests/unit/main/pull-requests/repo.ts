import { createGitHubClient } from '@src/main/adapters/github-cli'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { execFile } from 'node:child_process'
import { mkdir } from 'node:fs/promises'

import { join } from 'node:path'
import { promisify } from 'node:util'
import { vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'

import { gitCliOn } from '@src/main/adapters/git-cli/git-cli'
import { createPullRequestGit } from '@src/main/adapters/git-cli/pr-git'
import { createWorktree } from '@src/main/git/new-worktree'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkContexts } from '@src/main/work-contexts'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeGit } from '@tests/fakes/git'
import type { HostPlatform } from '@src/main/ports/host-platform'
import type { PrResult } from '@src/shared/pull-requests'

export const exec = promisify(execFile)
const runGit: HostPlatform['runGit'] = async (args, options) => {
  try {
    return { ...(await exec('git', [...args], { cwd: options.cwd, windowsHide: true })), exitCode: 0 }
  } catch {
    return { reason: 'failed' }
  }
}
export function ok<T>(reply: PrResult<T>): T {
  if ('reason' in reply) throw Error(reply.reason)
  return reply.value
}
export async function repo(path: string) {
  const root = absolutePath(join(path, 'main'))
  await mkdir(root)
  const run = (...args: string[]) => exec('git', args, { cwd: root, windowsHide: true })
  await run('init', '-b', 'main')
  await run('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-m', 'Start')
  const workContexts = createWorkContexts(memoryWorkContextStore(), nodeGitFiles)
  const context = await workContexts
    .as({ kind: 'user' })
    .create(root, { operationId: crypto.randomUUID(), title: 'Export', entries: [], provenance: { origin: 'user' } })
  if (!('value' in context)) throw Error(context.reason)
  const git = fakeGit()
  const folders = [root]
  git.nativeFolders.list = async () => ({ value: folders.map((path) => ({ key: path, path, busy: false })) })
  git.workflow.listWorktrees = async () => ({ value: (await run('worktree', 'list', '--porcelain')).stdout })
  git.worktrees.create = async (env, request) => {
    const result = await createWorktree(
      env,
      request,
      {
        cli: gitCliOn({ runGit }),
        files: nodeGitFiles,
        platform: pathPlatformFor(process.platform === 'win32' ? 'win32' : 'linux'),
        log: { error: vi.fn() },
        locationOf: async () => join(path, 'copies')
      },
      { remember: vi.fn() }
    )
    if ('path' in result) folders.push(absolutePath(result.path))
    return result
  }
  const { appData } = memoryAppData()
  const parts = {
    git,
    files: environmentFiles,
    prProfile: jsonPullRequests(appData),
    workflows: jsonWorkflows(appData),
    workContexts,
    ports: {
      pullRequestGit: createPullRequestGit(
        { runGit },
        createGitHubClient(async () => undefined)
      )
    }
  }
  return { root, parts, contextId: context.value.id }
}
