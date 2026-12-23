import type { PrInspection, PullRequest } from '../../../shared/pull-requests'
import type { HostPlatform } from '../../ports/host-platform'
import type { PullRequestGit, PrWrite, PrReply } from '../../ports/pull-request-git'
import { git, ready } from './publish-access'
import type { GitHubClient } from '../../ports/github-client'
import { compare, localMerge, paired, remote } from './pr-local'
import { interact } from './pr-interact'

import type { GitCall } from './publish-status'

async function guard<T>(work: () => Promise<PrReply<T>>): Promise<PrReply<T>> {
  try {
    return await work()
  } catch {
    return { reason: 'unavailable' }
  }
}

async function push(
  run: GitCall,
  policy: GitCall,
  env: string,
  url: string,
  pr: PullRequest,
  action: PrWrite,
  gh: GitHubClient
): Promise<PrReply<PullRequest>> {
  if (!(await ready(policy, env, true))) return { reason: 'forbidden' }
  if ((await run(env, ['remote', 'get-url', '--push', '--all', 'origin']))?.trim() !== url)
    return { reason: 'forbidden' }
  if (!action.login || (await gh.login()) !== action.login) return { reason: 'forbidden' }
  const result = await run(env, [
    '-c',
    'credential.interactive=false',
    '-c',
    'push.autoSetupRemote=false',
    '-c',
    'protocol.allow=never',
    '-c',
    'protocol.https.allow=always',
    '-c',
    'protocol.ssh.allow=always',
    'push',
    '--porcelain',
    '--no-follow-tags',
    '--recurse-submodules=no',
    '--',
    url,
    action.head + ':refs/heads/' + pr.branch
  ])
  return result === undefined ? { reason: 'unavailable' } : { value: pr }
}

export function createPullRequestGit(platform: Pick<HostPlatform, 'runGit'>, gh: GitHubClient): PullRequestGit {
  const run = git(platform)
  const policy = git(platform, true)
  async function inspect(env: string, pr: PullRequest): Promise<PrReply<PrInspection>> {
    const local = pr.local && paired(pr) ? await compare(run, env, pr) : undefined
    if (!pr.github) return localAccount(gh, local)
    const origin = await remote(run, env)
    if (!origin) return local ?? { reason: 'unsupported' }
    return gh.inspect(origin.repository, pr, local && 'value' in local ? local.value : undefined)
  }
  function blocked(pr: PullRequest) {
    return pr.closed || pr.merged
  }
  async function write(env: string, pr: PullRequest, action: PrWrite): Promise<PrReply<PullRequest>> {
    if (action.id !== pr.id || !paired(pr)) return { reason: 'invalid' }
    if (blocked(pr)) return { reason: 'blocked' }
    if (!pr.local) return remoteOnly(env, pr, action)
    const fresh = await compare(run, env, pr)
    if ('reason' in fresh) return fresh
    const refusal = inspectWrite(fresh.value, action)
    if (refusal) return refusal
    if (action.kind === 'merge' && !pr.github) return localMerge(run, policy, env, pr, action)
    return writeOrigin(env, pr, action, fresh.value.repository)
  }
  async function remoteOnly(env: string, pr: PullRequest, action: PrWrite): Promise<PrReply<PullRequest>> {
    if (action.kind !== 'merge' || !pr.github) return { reason: 'forbidden' }
    return writeOrigin(env, pr, action, action.repository)
  }
  async function writeOrigin(
    env: string,
    pr: PullRequest,
    action: PrWrite,
    repository?: string
  ): Promise<PrReply<PullRequest>> {
    const origin = await remote(run, env)
    if (!origin || origin.repository !== action.repository || origin.repository !== repository)
      return { reason: 'forbidden' }
    if (action.kind === 'merge') return gh.merge(origin.repository, pr, action)
    if (pr.github) return { reason: 'unsupported' }
    if (action.kind === 'push') return push(run, policy, env, origin.url, pr, action, gh)
    return gh.publish(origin.repository, pr, action)
  }
  return {
    interact: (env, pr, request) => guard(() => interact(run, gh, env, pr, request)),
    inspect: (env, pr) => guard(() => inspect(env, pr)),
    sync: (env) =>
      guard(async () => {
        const origin = await remote(run, env)
        return origin ? gh.list(origin.repository) : { reason: 'unsupported' }
      }),
    run: (env, pr, action) => guard(() => write(env, pr, action))
  }
}

function inspectWrite({ head, base, dirty, commits }: PrInspection, action: PrWrite) {
  if (head !== action.head || base !== action.base) return { reason: 'stale' } as const
  if (dirty) return { reason: 'dirty' } as const
  if (action.kind === 'merge' && !commits.length) return { reason: 'blocked' } as const
  return
}

async function localAccount(gh: GitHubClient, local?: PrReply<PrInspection>): Promise<PrReply<PrInspection>> {
  if (!local) return { reason: 'invalid' }
  if ('reason' in local || !local.value.repository) return local
  const login = await gh.login()
  return login ? { value: { ...local.value, login } } : local
}
