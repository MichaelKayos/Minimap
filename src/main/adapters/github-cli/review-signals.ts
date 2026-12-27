import * as v from 'valibot'
import type { PrPlatform } from '../../../shared/pr-platform'
import type { PullRequest } from '../../../shared/pull-requests'
import type { GitHubCall } from './command'

/** Eine gebündelte Leseabfrage je Seite beim ausdrücklichen Abgleich. Nie Grundlage einer Merge-Freigabe. */
const query = `query($owner:String!,$name:String!,$after:String){
 viewer{login}
 repository(owner:$owner,name:$name){
  nameWithOwner
  pullRequests(states:OPEN,first:25,after:$after,orderBy:{field:CREATED_AT,direction:ASC}){
   pageInfo{hasNextPage endCursor}
   nodes{
    number headRefOid reviewDecision
    reviewRequests(first:50){pageInfo{hasNextPage} nodes{requestedReviewer{... on User{login}}}}
    reviewThreads(first:100){pageInfo{hasNextPage} nodes{isResolved}}
    commits(last:1){nodes{commit{oid statusCheckRollup{state}}}}
   }
  }
 }
}`
const page = v.object({ hasNextPage: v.boolean() })
const row = v.object({
  number: v.pipe(v.number(), v.safeInteger()),
  headRefOid: v.string(),
  reviewDecision: v.nullable(v.string()),
  reviewRequests: v.object({
    pageInfo: page,
    nodes: v.array(v.object({ requestedReviewer: v.nullable(v.object({ login: v.optional(v.string()) })) }))
  }),
  reviewThreads: v.object({ pageInfo: page, nodes: v.array(v.object({ isResolved: v.boolean() })) }),
  commits: v.object({
    nodes: v.array(
      v.object({
        commit: v.object({ oid: v.string(), statusCheckRollup: v.nullable(v.object({ state: v.string() })) })
      })
    )
  })
})
const response = v.object({
  data: v.object({
    viewer: v.object({ login: v.string() }),
    repository: v.object({
      nameWithOwner: v.string(),
      pullRequests: v.object({
        pageInfo: v.object({ ...page.entries, endCursor: v.nullable(v.string()) }),
        nodes: v.array(row)
      })
    })
  })
})
function ci(state: string | undefined) {
  switch (state ?? '') {
    case 'ERROR':
    case 'FAILURE':
      return 'failed'
    case 'EXPECTED':
    case 'PENDING':
      return 'pending'
    case 'SUCCESS':
      return 'passed'
    default:
      return 'unknown'
  }
}
function attach(target: PrPlatform | undefined, item: v.InferOutput<typeof row>, login: string) {
  const commit = item.commits.nodes[0]?.commit
  if (!target || target.head !== item.headRefOid || commit?.oid !== target.head) return
  target.signals = {
    ci: ci(commit.statusCheckRollup?.state),
    requested: item.reviewRequests.nodes.some((request) => request.requestedReviewer?.login === login),
    changesRequested: item.reviewDecision === 'CHANGES_REQUESTED',
    unresolved: item.reviewThreads.nodes.filter((thread) => !thread.isResolved).length,
    partial: item.reviewThreads.pageInfo.hasNextPage || item.reviewRequests.pageInfo.hasNextPage
  }
}
async function read(gh: GitHubCall, repository: string, login: string, cursor: string) {
  const [owner, name] = repository.split('/')
  const args = [
    'api',
    '--hostname',
    'github.com',
    'graphql',
    '-f',
    'query=' + query,
    '-f',
    'owner=' + owner,
    '-f',
    'name=' + name
  ]
  if (cursor) args.push('-f', 'after=' + cursor)
  const result = v.safeParse(response, await gh(args).catch(() => undefined))
  if (!result.success) return
  const { viewer, repository: repo } = result.output.data
  if (viewer.login !== login || repo.nameWithOwner.toLowerCase() !== repository.toLowerCase()) return
  return repo.pullRequests
}
export async function enrichReviews(gh: GitHubCall, repository: string, login: string, items: PullRequest[]) {
  const targets = new Map<number, PrPlatform>()
  for (const item of items)
    if (item.platform && !item.closed && !item.merged) targets.set(item.platform.number, item.platform)
  let cursor = ''
  const seen = new Set<string>()
  while (targets.size && !seen.has(cursor) && seen.size < 100) {
    seen.add(cursor)
    const data = await read(gh, repository, login, cursor)
    if (!data) return
    for (const item of data.nodes) {
      attach(targets.get(item.number), item, login)
      targets.delete(item.number)
    }
    if (!data.pageInfo.hasNextPage || !data.pageInfo.endCursor) return
    cursor = data.pageInfo.endCursor
  }
}
