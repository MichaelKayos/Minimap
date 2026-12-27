import { it, expect, vi } from 'vitest'
import type { PullRequest } from '@src/shared/pull-requests'
import { enrichReviews } from '@src/main/adapters/github-cli/review-signals'
const repository = 'org/demo'
const head = 'a'.repeat(40)
function item(): PullRequest {
  return {
    id: 'pr',
    title: 'Map',
    description: '',
    stage: 'in-review',
    branch: 'map',
    base: 'main',
    worktree: null,
    contextId: null,
    local: false,
    closed: false,
    merged: false,
    platform: {
      kind: 'github',
      number: 1,
      head,
      repository,
      url: 'https://github.com/org/demo/pull/1',
      author: 'Lin',
      labels: [],
      draft: false
    },
    assignees: [],
    blockers: [],
    tickets: [],
    notes: [],
    approval: null,
    favorite: false
  }
}
function response(login: string, oid: string, state: string, first = false) {
  const node = {
    number: 1,
    headRefOid: head,
    reviewDecision: 'CHANGES_REQUESTED',
    reviewRequests: { pageInfo: { hasNextPage: false }, nodes: [{ requestedReviewer: { login } }] },
    reviewThreads: { pageInfo: { hasNextPage: true }, nodes: [{ isResolved: true }, { isResolved: false }] },
    commits: { nodes: [{ commit: { oid, statusCheckRollup: { state } } }] }
  }
  return {
    data: {
      viewer: { login },
      repository: {
        nameWithOwner: repository,
        pullRequests: { nodes: first ? [] : [node], pageInfo: { hasNextPage: first, endCursor: 'next' } }
      }
    }
  }
}
it.each([
  ['ERROR', 'failed'],
  ['FAILURE', 'failed'],
  ['EXPECTED', 'pending'],
  ['PENDING', 'pending'],
  ['SUCCESS', 'passed'],
  ['OTHER', 'unknown']
])('ordnet %s nur dem geprüften Stand zu', async (state, ci) => {
  const pr = item()
  const gh = vi.fn(async (args: string[]) => response('Ada', head, state, !args.includes('after=next')))
  await enrichReviews(gh, repository, 'Ada', [pr])
  expect(gh).toHaveBeenCalledTimes(2)
  expect(pr.platform?.signals).toEqual({ requested: true, changesRequested: true, unresolved: 1, partial: true, ci })
})
it('behält bei fremdem Konto, veraltetem Kopf und Lesefehler den unbekannten Zustand', async () => {
  const pr = item()
  for (const value of [response('Lin', head, 'SUCCESS'), response('Ada', 'old', 'SUCCESS'), null]) {
    await enrichReviews(async () => value, repository, 'Ada', [pr])
    expect(pr.platform?.signals).toBeUndefined()
  }
})
