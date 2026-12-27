/** Regeln des Dienstes für PRs einer Plattform (azure-devops/06): Diff, lokaler Vergleich, gekoppelte Nummern. */
import { expect, it, vi } from 'vitest'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import type { PullRequestGit } from '@src/main/ports/pull-request-git'
import { githubOnly } from '@tests/fakes/pull-request-git'
import { createPullRequests } from '@src/main/pull-requests'
import { newRecord, writeRecord } from '@src/main/pull-requests/records'
import { createWorkContexts } from '@src/main/work-contexts'
import { absolutePath } from '@src/shared/brands'
import type { PrInspection, PrResult, PullRequest } from '@src/shared/pull-requests'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeGit } from '@tests/fakes/git'
import { memoryFiles } from '@tests/fakes/memory-files'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const root = absolutePath('/test')
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const info: PrInspection = {
  head,
  base,
  dirty: false,
  diff: '+a',
  commits: [],
  checks: [],
  comments: [],
  checksPassed: true
}
function value<T>(reply: PrResult<T>): T {
  if ('reason' in reply) throw Error(reply.reason)
  return reply.value
}
async function setup() {
  const input = { contextId: 'c', title: 'CSV', description: '', tickets: [], branch: 'feature/csv', base: 'main' }
  const github = { number: 7, url: '', draft: false, head, labels: [], author: 'Kim', repository: 'x/y' }
  const paired = { ...newRecord('gekoppelt', input), platform: { ...github, kind: 'github' as const } }
  const foreign: PullRequest = {
    ...paired,
    id: 'azure',
    branch: 'feature/fern',
    contextId: null,
    local: false,
    platform: { ...github, kind: 'azure-devops', number: 12, repository: 'nordlicht/App/app' }
  }
  const git = fakeGit()
  git.workflow.listWorktrees = async () => ({ value: '' })
  const workContexts = createWorkContexts(memoryWorkContextStore(), nodeGitFiles)
  workContexts.projectId = async () => ({ value: 'project' })
  const { appData } = memoryAppData()
  const remote = {
    ...githubOnly,
    inspect: vi.fn<PullRequestGit['inspect']>(async () => ({ value: info })),
    sync: vi.fn<PullRequestGit['sync']>(async () => ({ value: { items: [foreign], login: 'Kim' } })),
    run: vi.fn<PullRequestGit['run']>(async () => ({ reason: 'unsupported' })),
    local: vi.fn<NonNullable<PullRequestGit['local']>>(async () => ({ value: info })),
    platform: vi.fn(async () => 'azure-devops' as const)
  }
  const service = createPullRequests({
    git,
    files: memoryFiles({ ['.minimap/pull-requests/' + paired.id + '.md']: writeRecord(paired) }),
    workContexts,
    prProfile: jsonPullRequests(appData),
    workflows: jsonWorkflows(appData),
    ports: { pullRequestGit: remote }
  })
  const synced = value(await service.sync(root, new AbortController().signal))
  return { service, remote, synced }
}

it('gibt dem Abgleich die gekoppelten PRs mit und nennt die Plattform', async () => {
  const { remote, synced } = await setup()
  expect(remote.sync.mock.calls[0]?.[2]).toMatchObject([{ kind: 'github', repository: 'x/y', number: 7 }])
  expect(synced.platform).toBe('azure-devops')
  expect(synced.items.map((pr) => pr.id).sort()).toEqual(['azure', 'gekoppelt'])
})
it('lehnt die Freigabe ohne Diff ab und nimmt sie mit Diff an', async () => {
  const { service, remote, synced } = await setup()
  const approve = { kind: 'approve', id: 'azure', head, base } as const
  remote.inspect.mockResolvedValueOnce({ value: { ...info, diff: '', diffMissing: true } })
  expect(await service.change(root, synced.revision, approve)).toEqual({ reason: 'no-diff' })
  const { revision } = value(await service.list(root))
  const approved = value(await service.change(root, revision, approve))
  expect(approved.items.find((pr) => pr.id === 'azure')?.approval).toBe(head + ':' + base)
})
it('lehnt die Freigabe ab, solange Checks offen, unbekannt oder nicht vorhanden sind', async () => {
  const { service, remote, synced } = await setup()
  const { checksPassed: _passed, ...unknown } = info
  for (const inspected of [{ ...info, checksPassed: false }, unknown]) {
    remote.inspect.mockResolvedValueOnce({ value: inspected })
    const approve = { kind: 'approve', id: 'azure', head, base } as const
    expect(await service.change(root, synced.revision, approve)).toEqual({ reason: 'blocked' })
  }
})
it('fragt für den lokalen Vergleich die Plattform nicht und kennzeichnet ihn', async () => {
  const { service, remote } = await setup()
  remote.inspect.mockClear()
  expect(await service.inspect(root, 'azure', undefined, true)).toMatchObject({
    value: { diff: '+a', onlyLocal: true }
  })
  expect(remote.inspect).not.toHaveBeenCalled()
  remote.local.mockResolvedValueOnce({ reason: 'no-diff' })
  expect(await service.inspect(root, 'azure', undefined, true)).toEqual({ reason: 'no-diff' })
})
