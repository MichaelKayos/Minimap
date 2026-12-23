import type { PrRemote } from '../../../shared/pr-remote'
import type { PullRequest } from '../../../shared/pull-requests'
import type { PrReply } from '../../ports/pull-request-git'
import type { GitHubClient } from '../../ports/github-client'
import type { GitCall } from './publish-status'
import { remote, paired, compare } from './pr-local'
function matches(pr: PullRequest, request: PrRemote) {
  return pr.github?.number === request.number && pr.github.repository.toLowerCase() === request.repository.toLowerCase()
}

async function pair(
  run: GitCall,
  client: GitHubClient,
  env: string,
  pr: PullRequest,
  input: Extract<PrRemote, { op: 'pair' }>
): Promise<PrReply<PullRequest>> {
  if (!pr.local || pr.github || !paired(pr) || pr.closed || pr.merged) return { reason: 'forbidden' }
  const local = await compare(run, env, pr)
  if ('reason' in local) return local
  if (local.value.head !== input.head || local.value.base !== input.base) return { reason: 'stale' }
  return client.pair(pr, input)
}
export async function interact(
  run: GitCall,
  client: GitHubClient,
  env: string,
  pr: PullRequest,
  input: PrRemote
): Promise<PrReply<PullRequest>> {
  if (input.op === 'unpair') {
    if (!pr.local || !matches(pr, input)) return { reason: 'forbidden' }
    return { value: { ...pr, github: null, approval: null } }
  }
  const origin = await remote(run, env)
  if (!origin || origin.repository !== input.repository) return { reason: 'forbidden' }
  if (input.op === 'pair') return pair(run, client, env, pr, input)
  if (!matches(pr, input)) return { reason: 'stale' }
  return client.interact(pr, input)
}
