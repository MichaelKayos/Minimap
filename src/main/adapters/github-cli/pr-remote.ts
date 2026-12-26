import * as v from 'valibot'
import { enrichReviews } from './review-signals'
import { sameRepository } from '../../../shared/pr-platform'
import { fromPlatform, onlyLocal, type PullRequest, type PrInspection } from '../../../shared/pull-requests'
import type { PrReply, PrWrite } from '../../ports/pull-request-git'
import type { GitHubCall } from './command'
import { ciState, remoteDiff, reviewNotes, timeOf } from './pr-pages'
import { oid } from '../git-cli/publish-status'

const user = v.object({ login: v.string() })
const sha = v.pipe(v.string(), v.regex(oid))
const ref = v.object({ ref: v.string(), sha, repo: v.nullable(v.object({ full_name: v.string() })) })
const pull = v.object({
  number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  changed_files: v.optional(v.number()),
  additions: v.optional(v.number()),
  deletions: v.optional(v.number()),
  comments: v.optional(v.number()),
  review_comments: v.optional(v.number()),
  commits: v.optional(v.number()),
  title: v.string(),
  body: v.nullable(v.string()),
  draft: v.boolean(),
  state: v.picklist(['open', 'closed']),
  merged_at: v.nullable(v.string()),
  updated_at: v.nullish(v.string()),
  user: v.nullable(user),
  assignees: v.optional(v.array(user), []),
  labels: v.array(v.object({ name: v.string() })),
  head: ref,
  base: ref
})
type Entry = v.InferOutput<typeof pull>
/** Das Repository aus einer Adresse von `origin` bei github.com, über HTTPS oder SSH. */
export function repositoryOf(url: string) {
  const host = /^(https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)/i
  if (!host.test(url)) return undefined
  const path = url.replace(host, '').replace(/\.git$/, '')
  return /^[a-z0-9][a-z0-9-]*\/[a-z0-9_-][a-z0-9_.-]*$/i.test(path) ? path : undefined
}
export function api(gh: GitHubCall, path: string, ...args: string[]) {
  return gh(['api', '--hostname', 'github.com', path, ...args])
}
export function item(repository: string, p: Entry): PullRequest {
  const labels = p.labels.map((l) => l.name)
  const updatedAt = timeOf(p.updated_at)
  return {
    ...fromPlatform(labels),
    id: 'github-' + repository.toLowerCase().replace('/', '--') + '-' + p.number,
    title: p.title,
    description: p.body ?? '',
    assignees: p.assignees.map((person) => person.login),
    branch: p.head.ref,
    base: p.base.ref,
    platform: {
      kind: 'github',
      repository,
      number: p.number,
      url: 'https://github.com/' + repository + '/pull/' + p.number,
      head: p.head.sha,
      draft: p.draft,
      labels,
      author: p.user?.login ?? '',
      ...(p.head.repo?.full_name.toLowerCase() !== repository.toLowerCase() && { fork: true as const })
    },
    merged: p.merged_at !== null,
    closed: p.state === 'closed',
    ...(updatedAt !== undefined && { updatedAt })
  }
}

export async function list(
  gh: GitHubCall,
  repository: string,
  state: 'all' | 'open' = 'all'
): Promise<PrReply<{ items: PullRequest[]; login: string }>> {
  const me = v.safeParse(user, await api(gh, 'user'))
  if (!me.success) return { reason: 'offline' }
  const byNumber = new Map<number, PullRequest>()
  for (let page = 1; page <= 1000; page++) {
    const result = await api(
      gh,
      'repos/' + repository + '/pulls?state=' + state + '&sort=created&direction=asc&per_page=50&page=' + page,
      '--jq',
      'map({number,title,body,draft,state,merged_at,updated_at,user:{login:.user.login},assignees:[.assignees[]|{login}],labels:[.labels[]|{name}],head:{ref:.head.ref,sha:.head.sha,repo:.head.repo|if . then {full_name} else null end},base:{ref:.base.ref,sha:.base.sha,repo:{full_name:.base.repo.full_name}}})'
    )
    const pulls = v.safeParse(v.array(pull), result)
    if (!pulls.success) return { reason: 'offline' }
    for (const row of pulls.output) {
      if (row.base.repo?.full_name.toLowerCase() !== repository.toLowerCase() || byNumber.has(row.number))
        return { reason: 'conflict' }
      byNumber.set(row.number, item(repository, row))
    }
    if (pulls.output.length < 50) {
      const items = Array.from(byNumber.values())
      await enrichReviews(gh, repository, me.output.login, items)
      return { value: { items, login: me.output.login } }
    }
  }
  return { reason: 'unsupported' }
}

async function current(gh: GitHubCall, repository: string, pr: PullRequest) {
  if (!pr.platform || !sameRepository(pr.platform, { repository })) return
  const { number } = pr.platform
  if (!Number.isSafeInteger(number) || number < 1) return
  return readPull(gh, repository, number)
}

export async function readPull(gh: GitHubCall, repository: string, number: number) {
  const parsed = v.safeParse(pull, await api(gh, 'repos/' + repository + '/pulls/' + number))
  if (
    parsed.success &&
    parsed.output.number === number &&
    parsed.output.base.repo?.full_name.toLowerCase() === repository.toLowerCase()
  )
    return parsed.output
}

const roots = v.array(
  v.object({
    id: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    user: v.nullable(user),
    assignees: v.optional(v.array(user), []),
    body: v.string(),
    in_reply_to_id: v.nullish(v.number())
  })
)
function discussion(account: unknown, repository: string, row: Entry, inline: unknown) {
  if (!v.is(user, account)) return {}
  const threads = v.is(roots, inline)
    ? inline
        .filter((comment) => !comment.in_reply_to_id)
        .map((c) => ({ id: c.id, title: '#' + c.id + ' · ' + (c.user?.login ?? '—') + ' · ' + c.body.slice(0, 120) }))
    : []
  return {
    discussion: {
      repository,
      number: row.number,
      head: row.head.sha,
      login: account.login,
      description: row.body ?? '',
      threads
    }
  }
}
export async function online(
  gh: GitHubCall,
  repository: string,
  pr: PullRequest,
  local?: PrInspection
): Promise<PrReply<PrInspection>> {
  const row = await current(gh, repository, pr)
  if (!row) return onlyLocal(await unreachable(gh), local)
  if (local && (local.head !== row.head.sha || local.base !== row.base.sha)) return onlyLocal('differs', local)
  const result = await reviewData(gh, repository, row, local)
  return 'reason' in result ? onlyLocal(result.reason, local) : result
}
/** Der Exit-Code sagt ohne Netz, ob ein Zugang hinterlegt ist; das Token selbst verlässt `command.ts` nicht. */
export async function unreachable(gh: GitHubCall) {
  return (await gh(['auth', 'token', '--hostname', 'github.com'])) === true ? 'offline' : 'signed-out'
}
export async function loginOf(gh: GitHubCall) {
  const account = await api(gh, 'user')
  return v.is(user, account) ? account.login : undefined
}
async function reviewData(
  gh: GitHubCall,
  repository: string,
  row: Entry,
  local?: PrInspection
): Promise<{ value: PrInspection } | { reason: 'unavailable' | 'stale' }> {
  const root = 'repos/' + repository + '/'
  const path = root + 'pulls/' + row.number
  const read = (route: string) => api(gh, route)
  const [login, status, comments, changes] = await Promise.all([
    loginOf(gh),
    ciState(read, root, row.head.sha),
    reviewNotes(read, root, row.number, row),
    local ?? remoteDiff(read, path, row)
  ])
  if (!changes || !comments || !status || !login) return { reason: 'unavailable' }
  const latest = await readPull(gh, repository, row.number)
  if (!latest || !sameReview(row, latest)) return { reason: 'stale' }
  return {
    value: {
      head: row.head.sha,
      base: row.base.sha,
      repository,
      dirty: false,
      ...changes,
      ...discussion({ login }, repository, row, comments.inline),
      comments: comments.comments,
      messages: comments.messages,
      ...status,
      login
    }
  }
}
function sameReview(previous: Entry, latest: Entry) {
  return (
    previous.head.sha === latest.head.sha &&
    previous.base.sha === latest.base.sha &&
    previous.comments === latest.comments &&
    previous.review_comments === latest.review_comments &&
    previous.changed_files === latest.changed_files &&
    previous.body === latest.body
  )
}

const refHash = v.object({ object: v.object({ sha }) })
async function tipOf(gh: GitHubCall, repository: string, branch: string) {
  const encoded = branch.split('/').map(encodeURIComponent).join('/')
  const result = v.safeParse(refHash, await api(gh, 'repos/' + repository + '/git/ref/heads/' + encoded))
  return result.success ? result.output.object.sha : undefined
}
async function confirmedLogin(gh: GitHubCall, action: PrWrite) {
  return !!action.login && (await loginOf(gh)) === action.login
}
export async function publish(
  gh: GitHubCall,
  repository: string,
  pr: PullRequest,
  action: PrWrite
): Promise<PrReply<PullRequest>> {
  if (pr.platform || !pr.branch || !pr.base) return { reason: 'invalid' }
  const root = 'repos/' + repository + '/'
  const [head, base] = await Promise.all([tipOf(gh, repository, pr.branch), tipOf(gh, repository, pr.base)])
  if (head !== action.head || base !== action.base) return { reason: 'stale' }
  if (!(await confirmedLogin(gh, action))) return { reason: 'forbidden' }
  const result = v.safeParse(
    pull,
    await api(
      gh,
      root + 'pulls',
      '-X',
      'POST',
      '-f',
      'base=' + pr.base,
      '-f',
      'head=' + pr.branch,
      '-f',
      'title=' + pr.title,
      '-f',
      'body=' + pr.description,
      '-F',
      'draft=true'
    )
  )
  if (!result.success) return { reason: 'unavailable' }
  return confirmedDraft(result.output, pr, repository, head)
}
function confirmedDraft(p: Entry, pr: PullRequest, repository: string, head: string): PrReply<PullRequest> {
  if (
    !p.draft ||
    p.head.repo?.full_name.toLowerCase() !== repository.toLowerCase() ||
    p.head.sha !== head ||
    p.base.ref !== pr.base ||
    p.head.ref !== pr.branch ||
    p.base.repo?.full_name.toLowerCase() !== repository.toLowerCase()
  )
    return { reason: 'conflict' }
  return { value: { ...pr, platform: item(repository, p).platform } }
}

function blocked(row: Entry) {
  return row.state !== 'open' || row.draft || row.labels.some((l) => l.name === 'blocked')
}
export async function mergeRemote(
  gh: GitHubCall,
  repository: string,
  pr: PullRequest,
  action: PrWrite
): Promise<PrReply<PullRequest>> {
  const row = await current(gh, repository, pr)
  if (!row) return { reason: 'offline' }
  if (blocked(row)) return { reason: 'blocked' }
  if (!sameBranches(row, pr, action)) return { reason: 'stale' }
  return completeMerge(gh, repository, pr, action, row)
}
async function completeMerge(
  gh: GitHubCall,
  repository: string,
  pr: PullRequest,
  action: PrWrite,
  row: Entry
): Promise<PrReply<PullRequest>> {
  const status = await ciState((path) => api(gh, path), 'repos/' + repository + '/', row.head.sha)
  if (!status?.checksPassed) return { reason: 'blocked' }
  const latest = await current(gh, repository, pr)
  if (!latest || blocked(latest) || !sameBranches(latest, pr, action) || !sameReview(row, latest))
    return { reason: 'stale' }
  return sendMerge(gh, repository, pr, action, row.number)
}

// Die Kontobestätigung folgt unmittelbar vor dem Schreiben, nach allen lesenden Aufrufen.
async function sendMerge(
  gh: GitHubCall,
  repository: string,
  pr: PullRequest,
  action: PrWrite,
  number: number
): Promise<PrReply<PullRequest>> {
  if (!(await confirmedLogin(gh, action))) return { reason: 'forbidden' }
  const result = await api(
    gh,
    'repos/' + repository + '/pulls/' + number + '/merge',
    '-X',
    'PUT',
    '-f',
    'sha=' + action.head,
    '-f',
    'merge_method=' + (action.strategy ?? 'squash')
  )
  if (!v.is(v.object({ merged: v.literal(true) }), result)) return { reason: 'conflict' }
  return { value: { ...pr, merged: true, closed: true } }
}

export function sameBranches(row: Entry, pr: PullRequest, expected: { head: string; base: string }) {
  return (
    row.head.sha === expected.head &&
    row.base.sha === expected.base &&
    row.head.ref === pr.branch &&
    row.base.ref === pr.base
  )
}
