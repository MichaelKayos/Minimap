import * as v from 'valibot'
import type { PrRemote } from '../../../shared/pr-remote'
import type { PullRequest } from '../../../shared/pull-requests'
import type { PrReply } from '../../ports/pull-request-git'
import type { GitHubCall } from './command'

import { api, item, readPull, sameBranches } from './pr-remote'

type Comment = Extract<PrRemote, { op: 'comment' }>
const user = v.object({ login: v.string() })
const comment = v.object({
  id: v.number(),
  body: v.string(),
  user: v.nullable(user),
  in_reply_to_id: v.nullish(v.number())
})
const pageSchema = v.array(comment)

// Derselbe Text vom selben Konto im selben Thread gilt auch nach verlorener Antwort als zugestellt.
function identical(row: v.InferOutput<typeof comment>, input: Comment) {
  return (
    row.user?.login === input.login &&
    (row.in_reply_to_id ?? null) === input.reply &&
    row.body.replaceAll('\r\n', '\n') === input.body.replaceAll('\r\n', '\n')
  )
}

async function send(gh: GitHubCall, pr: PullRequest, input: Comment): Promise<PrReply<PullRequest>> {
  if (!input.body.trim()) return { reason: 'invalid' }
  const root = 'repos/' + input.repository + '/'
  const pull = root + 'pulls/' + input.number + '/comments'
  const path = input.reply === null ? root + 'issues/' + input.number + '/comments' : pull
  let found = input.reply === null
  for (let page = 1; page <= 100; page++) {
    const result = await api(gh, path + '?per_page=100&page=' + page)
    if (!v.is(pageSchema, result)) return { reason: 'offline' }
    if (result.some((row) => identical(row, input))) return { value: pr }
    if (result.some((row) => row.id === input.reply && !row.in_reply_to_id)) found = true
    if (result.length === 100) continue
    if (!found) return { reason: 'missing' }
    return post(gh, pr, input, path, pull)
  }
  return { reason: 'unsupported' }
}
async function post(
  gh: GitHubCall,
  pr: PullRequest,
  input: Comment,
  path: string,
  pull: string
): Promise<PrReply<PullRequest>> {
  const destination = input.reply === null ? path : pull + '/' + input.reply + '/replies'
  const answer = await api(gh, destination, '-X', 'POST', '-f', 'body=' + input.body)
  if (!v.is(comment, answer) || !identical(answer, input)) return { reason: 'unavailable' }
  return { value: pr }
}

export async function pairRemote(
  gh: GitHubCall,
  pr: PullRequest,
  input: Extract<PrRemote, { op: 'pair' }>
): Promise<PrReply<PullRequest>> {
  const row = await readPull(gh, input.repository, input.number)
  if (!row) return { reason: 'offline' }
  if (row.state !== 'open' || row.head.repo?.full_name.toLowerCase() !== input.repository.toLowerCase())
    return { reason: 'forbidden' }
  if (!sameBranches(row, pr, input)) return { reason: 'stale' }
  return { value: { ...pr, github: item(input.repository, row).github, approval: null } }
}

const changed = v.object({ body: v.string(), number: v.number() })
async function syncText(
  gh: GitHubCall,
  pr: PullRequest,
  input: Extract<PrRemote, { op: 'pull' | 'push' }>,
  body: string
): Promise<PrReply<PullRequest>> {
  if (!pr.local || pr.description !== input.local) return { reason: 'stale' }
  if (input.op === 'push' && body === input.local) return { value: pr }
  if (body !== input.previous) return { reason: 'conflict' }
  if (input.op === 'pull') return { value: { ...pr, description: body, approval: null } }
  return updateDescription(gh, pr, input)
}
async function updateDescription(
  gh: GitHubCall,
  pr: PullRequest,
  input: Extract<PrRemote, { op: 'pull' | 'push' }>
): Promise<PrReply<PullRequest>> {
  const result = await api(
    gh,
    'repos/' + input.repository + '/pulls/' + input.number,
    '-X',
    'PATCH',
    '-f',
    'body=' + input.local
  )
  if (!v.is(changed, result) || result.number !== input.number || result.body !== input.local)
    return { reason: 'unavailable' }
  return { value: pr }
}

export async function authenticatedInteraction(
  gh: GitHubCall,
  pr: PullRequest,
  input: Exclude<PrRemote, { op: 'pair' | 'unpair' }>
): Promise<PrReply<PullRequest>> {
  const authenticated = await api(gh, 'user')
  if (!v.is(user, authenticated)) return { reason: 'offline' }
  if (authenticated.login !== input.login) return { reason: 'forbidden' }
  const row = await readPull(gh, input.repository, input.number)
  if (!row) return { reason: 'offline' }
  if (row.head.sha !== input.head) return { reason: 'stale' }
  if (input.op === 'comment') return send(gh, pr, input)
  return syncText(gh, pr, input, row.body ?? '')
}
