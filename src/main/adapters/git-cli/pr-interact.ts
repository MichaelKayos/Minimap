import type { PrRemote } from '../../../shared/pr-remote'
import { samePullRequest } from '../../../shared/pr-platform'
import type { PullRequest } from '../../../shared/pull-requests'
import type { PrReply } from '../../ports/pull-request-git'
import type { PullRequestPlatform } from '../../ports/pull-request-platform'
import type { GitCall } from './publish-status'
import { remote, paired, compare } from './pr-local'

const matches = ({ platform }: PullRequest, request: PrRemote): boolean =>
  !!platform && samePullRequest(platform, request)

async function pair(
  run: GitCall,
  platform: PullRequestPlatform,
  env: string,
  pr: PullRequest,
  input: Extract<PrRemote, { op: 'pair' }>
): Promise<PrReply<PullRequest>> {
  if (!pr.local || pr.platform || !paired(pr) || pr.closed || pr.merged) return { reason: 'forbidden' }
  const local = await compare(run, env, pr, [platform])
  if ('reason' in local) return local
  if (local.value.head !== input.head || local.value.base !== input.base) return { reason: 'stale' }
  return platform.pair(pr, input)
}
export async function interact(
  run: GitCall,
  platforms: readonly PullRequestPlatform[],
  env: string,
  pr: PullRequest,
  input: PrRemote
): Promise<PrReply<PullRequest>> {
  if (input.op === 'unpair') {
    if (!pr.local || !matches(pr, input)) return { reason: 'forbidden' }
    return { value: { ...pr, platform: null, approval: null } }
  }
  const origin = await remote(run, env, platforms)
  if (!origin || origin.repository !== input.repository) return { reason: 'forbidden' }
  if (input.op === 'pair') return pair(run, origin.platform, env, pr, input)
  if (!matches(pr, input) || pr.platform?.kind !== origin.platform.kind) return { reason: 'stale' }
  return origin.platform.interact(pr, input)
}
