import type { PrInspection, PullRequest } from '../../../shared/pull-requests'
import type { HostPlatform } from '../../ports/host-platform'
import type { PullRequestGit, PrWrite, PrReply } from '../../ports/pull-request-git'
import { git, pushCommit, ready } from './publish-access'
import type { GitHubClient } from '../../ports/github-client'
import type { PrAccount, PullRequestPlatform } from '../../ports/pull-request-platform'
import { changesBetween, compare, compareKnown, localMerge, paired, readable, remote } from './pr-local'
import { fetchCommits } from './pr-commits'
import { interact } from './pr-interact'
import { branchReader, fetchOrigin, localTexts } from './pr-branches'
import { sameRepository } from '../../../shared/pr-platform'

import type { GitCall } from './publish-status'

async function guard<T>(work: () => Promise<PrReply<T>>): Promise<PrReply<T>> {
  try {
    return await work()
  } catch {
    return { reason: 'unavailable' }
  }
}

/** Nennt die Plattform eine Kennung, zählt nur sie; ein Anzeigename kann mehrmals vorkommen. */
function sameAccount(me: PrAccount, { login, account }: PrWrite) {
  return me.account === account && (account !== undefined || (!!login && me.login === login))
}

async function push(
  run: GitCall,
  policy: GitCall,
  env: string,
  { url, platform }: { url: string; platform: PullRequestPlatform },
  pr: PullRequest,
  action: PrWrite
): Promise<PrReply<PullRequest>> {
  if (!(await ready(policy, env, true))) return { reason: 'forbidden' }
  if ((await run(env, ['remote', 'get-url', '--push', '--all', 'origin']))?.trim() !== url)
    return { reason: 'forbidden' }
  const me = await platform.account()
  if ('reason' in me) return me
  if (!sameAccount(me.value, action)) return { reason: 'forbidden' }
  if (!pr.branch) return { reason: 'invalid' }
  const result = await pushCommit(run, env, { url, head: action.head, branch: pr.branch })
  return result === undefined ? { reason: 'unavailable' } : { value: pr }
}

export function createPullRequestGit(
  platform: Pick<HostPlatform, 'runGit'>,
  gh: GitHubClient,
  other?: (env: string) => PullRequestPlatform
): PullRequestGit {
  const run = git(platform)
  const policy = git(platform, true)
  const platforms = (env: string) => (other ? [gh, other(env)] : [gh])
  const originOf = (env: string) => remote(run, env, platforms(env))
  async function inspect(env: string, pr: PullRequest, signal?: AbortSignal): Promise<PrReply<PrInspection>> {
    const local = readable(pr) ? await compare(run, env, pr, platforms(env)) : undefined
    const origin = await originOf(env)
    if (!pr.platform) return localAccount(origin?.platform, local, signal)
    if (origin?.platform.kind !== pr.platform.kind) return local ?? { reason: 'unsupported' }
    const known = local && 'value' in local ? local.value : undefined
    const online = await origin.platform.inspect(origin.repository, pr, known, signal)
    if ('reason' in online || !online.value.diffMissing) return online
    const { diffMissing: _missing, ...rest } = online.value
    const changes = await changesBetween(run, env, rest.head, rest.base)
    return changes ? { value: { ...rest, ...changes } } : online
  }
  function blocked(pr: PullRequest) {
    return pr.closed || pr.merged
  }
  async function write(env: string, pr: PullRequest, action: PrWrite): Promise<PrReply<PullRequest>> {
    if (action.id !== pr.id || !paired(pr)) return { reason: 'invalid' }
    if (blocked(pr)) return { reason: 'blocked' }
    if (!pr.local) return remoteOnly(env, pr, action)
    const fresh = await compare(run, env, pr, platforms(env))
    if ('reason' in fresh) return fresh
    const refusal = inspectWrite(fresh.value, action)
    if (refusal) return refusal
    if (action.kind === 'merge' && !pr.platform) return localMerge(run, policy, env, pr, action)
    return writeOrigin(env, pr, action, fresh.value.repository)
  }
  async function remoteOnly(env: string, pr: PullRequest, action: PrWrite): Promise<PrReply<PullRequest>> {
    if (action.kind !== 'merge' || !pr.platform) return { reason: 'forbidden' }
    return writeOrigin(env, pr, action, action.repository)
  }
  async function writeOrigin(
    env: string,
    pr: PullRequest,
    action: PrWrite,
    repository?: string
  ): Promise<PrReply<PullRequest>> {
    const origin = await originOf(env)
    if (!origin || origin.repository !== action.repository || origin.repository !== repository)
      return { reason: 'forbidden' }
    if (pr.platform && pr.platform.kind !== origin.platform.kind) return { reason: 'stale' }
    if (action.kind === 'merge') return origin.platform.merge(origin.repository, pr, action)
    if (pr.platform) return { reason: 'unsupported' }
    // Schon vor dem Push: Sonst läge der Branch beim Dienst, und der PR ließe sich nicht anlegen.
    const long = tooLong(origin.platform, pr)
    if (long) return { reason: long }
    if (action.kind === 'push') return push(run, policy, env, origin, pr, action)
    return origin.platform.publish(origin.repository, pr, action)
  }
  return {
    branches: branchReader(run),
    fetch: (env) => fetchOrigin(run, env),
    workflows: (env, input) =>
      guard(async () => {
        const origin = await remote(run, env, [gh])
        if (!gh.workflows || origin?.repository !== input.repository) return { reason: 'forbidden' }
        return gh.workflows(origin.repository, input)
      }),
    interact: (env, pr, request) => guard(() => interact(run, platforms(env), env, pr, request)),
    inspect: (env, pr, signal) => guard(() => inspect(env, pr, signal)),
    sync: (env, signal, linked = []) =>
      guard(async () => {
        const origin = await originOf(env)
        if (!origin) return { reason: 'unsupported' }
        const own = linked.filter((at) => at.kind === origin.platform.kind && sameRepository(at, origin))
        return origin.platform.list(
          origin.repository,
          signal,
          own.map(({ number }) => number)
        )
      }),
    async refresh(env, known) {
      try {
        const origin = await remote(run, env, [gh])
        if (!origin || !gh.refresh) return { reason: 'unsupported' }
        return await gh.refresh(origin.repository, known)
      } catch {
        return { reason: 'unavailable' }
      }
    },
    local: (env, pr) =>
      guard(() => (readable(pr) ? compare(run, env, pr, platforms(env)) : compareKnown(run, env, pr))),
    fetchCommits: (env, pr) =>
      guard(async () => {
        const origin = await originOf(env)
        if (!origin || origin.platform.kind !== pr.platform?.kind) return { reason: 'unsupported' }
        // Seit dem letzten Abgleich zeigt `origin` woanders hin; dort kann dieselbe Nummer ein anderer PR sein.
        if (!sameRepository(pr.platform, origin)) return { reason: 'stale' }
        return fetchCommits(run, env, origin.url, pr)
      }),
    platform: async (env) => (await originOf(env))?.platform.kind,
    withPlatform: (added) => createPullRequestGit(platform, gh, added),
    async watched(env, known) {
      try {
        const origin = await remote(run, env, [gh])
        if (!origin) return { reason: 'no-repository' }
        return await gh.watched(origin.repository, known?.repository === origin.repository ? known : undefined)
      } catch {
        return { reason: 'unavailable' }
      }
    },
    async texts(env, files) {
      const local = await localTexts(run, env, files)
      const absent = files.filter((_, index) => !local[index])
      if (!absent.length) return local.map((file) => file?.text)
      const origin = await remote(run, env, [gh])
      const fetched = origin && (await gh.texts?.(origin.repository, absent))
      return fetched && local.map((file) => (file ? file.text : fetched.shift()))
    },
    async handOver(env, order) {
      try {
        const origin = await remote(run, env, [gh])
        return origin && gh.handOver ? await gh.handOver(origin.repository, order) : { reason: 'github' }
      } catch {
        return { reason: 'uncertain' }
      }
    },
    async claims(env) {
      const origin = await remote(run, env, [gh])
      return origin ? { value: gh.claims(origin.repository) } : { reason: 'no-repository' }
    },
    fastlane: (env, pr, change) =>
      guard(async () => {
        const origin = await remote(run, env, [gh])
        // Dieselbe Nummer meint in einem anderen Repository einen anderen Pull Request.
        if (!pr.github || !origin || !sameRepository(origin, pr.github)) return { reason: 'unsupported' }
        return gh.fastlane(origin.repository, pr.github.number, change)
      }),
    run: (env, pr, action) => guard(() => write(env, pr, action))
  }
}

function tooLong({ titleLimit = Infinity, descriptionLimit = Infinity }: PullRequestPlatform, pr: PullRequest) {
  if (pr.title.length > titleLimit) return 'title-too-long'
  return pr.description.length > descriptionLimit ? 'too-long' : undefined
}

function inspectWrite({ head, base, dirty, commits }: PrInspection, action: PrWrite) {
  if (head !== action.head || base !== action.base) return { reason: 'stale' } as const
  if (dirty) return { reason: 'dirty' } as const
  if (action.kind === 'merge' && !commits.length) return { reason: 'blocked' } as const
  return
}

/** Ergänzt das Konto für die Rückfrage vor dem Veröffentlichen; ohne es bleibt der lokale Vergleich, wie er ist. */
async function localAccount(
  platform: PullRequestPlatform | undefined,
  local?: PrReply<PrInspection>,
  signal?: AbortSignal
): Promise<PrReply<PrInspection>> {
  if (!local) return { reason: 'invalid' }
  if ('reason' in local || !local.value.repository || !platform) return local
  const me = await platform.account(signal).catch(() => undefined)
  return !me || 'reason' in me ? local : { value: { ...local.value, ...me.value } }
}
