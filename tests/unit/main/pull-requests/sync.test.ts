/** Abgleich und Details ohne Sperre (azure-devops/12), am Dienst mit verzögerten Antworten der Plattform. */
import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { PrPlatform } from '@src/shared/pr-platform'
import type { PrInspection, PrResult, PullRequest } from '@src/shared/pull-requests'
import type { PrReply, PullRequestGit } from '@src/main/ports/pull-request-git'
import { githubOnly } from '@tests/fakes/pull-request-git'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { createPullRequests } from '@src/main/pull-requests'
import { newRecord, writeRecord } from '@src/main/pull-requests/records'
import { createWorkContexts } from '@src/main/work-contexts'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeGit } from '@tests/fakes/git'
import { deferred } from '@tests/support/deferred'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const root = absolutePath('/test')
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const github: PrPlatform = {
  kind: 'github',
  repository: 'x/y',
  number: 7,
  url: 'https://github.com/x/y/pull/7',
  draft: true,
  author: 'Kim',
  labels: [],
  head
}
const info: PrInspection = { head, base, dirty: false, diff: '', commits: ['a'], checks: [], comments: [] }
type List = PrReply<{ items: PullRequest[]; login: string | null }>

function value<T>(reply: PrResult<T>): T {
  if ('reason' in reply) throw Error(reply.reason)
  return reply.value
}

function setup() {
  const input = { contextId: 'c', title: 'CSV', description: '', tickets: [], branch: 'feature/csv', base: 'main' }
  const one = newRecord('one', input)
  const two = newRecord('two', { ...input, branch: 'feature/zwei' })
  const files = memoryFiles(
    Object.fromEntries([one, two].map((pr) => ['.minimap/pull-requests/' + pr.id + '.md', writeRecord(pr)]))
  )
  const git = fakeGit()
  git.workflow.listWorktrees = async () => ({
    value: 'worktree /test\nHEAD ' + head + '\nbranch refs/heads/feature/csv\n\n'
  })
  const workContexts = createWorkContexts(memoryWorkContextStore(), nodeGitFiles)
  workContexts.projectId = async () => ({ value: 'project' })
  const { appData } = memoryAppData()
  const listed = deferred<List>()
  const published = deferred<PrReply<PullRequest>>()
  const remote = {
    ...githubOnly,
    inspect: vi.fn<PullRequestGit['inspect']>(async () => ({ value: info })),
    sync: vi.fn<PullRequestGit['sync']>(() => listed.promise),
    run: vi.fn<PullRequestGit['run']>(() => published.promise)
  }
  const service = createPullRequests({
    git,
    files,
    workContexts,
    prProfile: jsonPullRequests(appData),
    workflows: jsonWorkflows(appData),
    ports: { pullRequestGit: remote }
  })
  const list = async () => value(await service.list(root))
  const foreign: PullRequest = { ...one, id: 'foreign', branch: 'feature/fremd', platform: github, local: false }
  const publish = async () =>
    service.change(root, (await list()).revision, { kind: 'publish', id: 'one', head, base, repository: 'x/y' })
  const started = (method: keyof typeof remote) => vi.waitFor(() => expect(remote[method]).toHaveBeenCalled())
  return { service, remote, listed, published, list, publish, started, one, foreign }
}
const signal = () => new AbortController().signal

it('lässt während des Abgleichs jeden PR ändern und behält die Änderung', async () => {
  const { service, listed, list, started, foreign } = setup()
  const sync = service.sync(root, signal())
  await started('sync')
  const changed = value(await service.change(root, (await list()).revision, { kind: 'favorite', id: 'two' }))
  expect(changed.items.find((p) => p.id === 'two')?.favorite).toBe(true)
  listed.resolve({ value: { items: [foreign], login: 'Kim' } })
  const synced = value(await sync)
  expect(synced.login).toBe('Kim')
  expect(synced.items.map((p) => p.id).sort()).toEqual(['foreign', 'one', 'two'])
  expect(synced.items.find((p) => p.id === 'two')?.favorite).toBe(true)
})

it('verwirft das Ergebnis, wenn währenddessen veröffentlicht wurde, auch wenn das noch läuft', async () => {
  const { service, listed, published, list, publish, started, one, foreign } = setup()
  const sync = service.sync(root, signal())
  await started('sync')
  const publishing = publish()
  await started('run')
  listed.resolve({ value: { items: [foreign], login: 'Kim' } })
  published.resolve({ value: { ...one, platform: github } })
  expect(value(await publishing).items.find((p) => p.id === 'one')?.platform).toEqual(github)
  expect(await sync).toEqual({ reason: 'stale' })
  const after = await list()
  expect(after.syncedAt).toBeNull()
  expect(after.items.find((p) => p.id === 'one')?.platform?.number).toBe(7)
})

it('verwirft es auch, wenn der Ausgang des Schreibens unbekannt ist', async () => {
  const { service, listed, published, publish, started, foreign } = setup()
  const sync = service.sync(root, signal())
  await started('sync')
  published.resolve({ reason: 'unavailable' })
  expect(await publish()).toEqual({ reason: 'unavailable' })
  listed.resolve({ value: { items: [foreign], login: 'Kim' } })
  expect(await sync).toEqual({ reason: 'stale' })
})

it('bleibt während eines schreibenden Vorgangs lesbar; ein zweiter Schreiber wartet nicht', async () => {
  const { service, published, list, publish, started, one } = setup()
  const publishing = publish()
  await started('run')
  const read = await list()
  expect(read.items).toHaveLength(2)
  expect(value(await service.inspect(root, 'two')).head).toBe(head)
  expect(await service.change(root, read.revision, { kind: 'favorite', id: 'two' })).toEqual({ reason: 'busy' })
  published.resolve({ value: { ...one, platform: github } })
  await publishing
})

it('übernimmt nach einem Abbruch nichts und lässt danach neu abgleichen', async () => {
  const { service, remote, listed, list, started, foreign } = setup()
  const stop = new AbortController()
  const sync = service.sync(root, stop.signal)
  await started('sync')
  expect(await service.sync(root, signal())).toEqual({ reason: 'busy' })
  expect(remote.sync.mock.calls[0]?.[1]).toBe(stop.signal)
  stop.abort()
  listed.resolve({ value: { items: [foreign], login: 'Kim' } })
  expect(await sync).toEqual({ reason: 'cancelled' })
  expect((await list()).items).toHaveLength(2)
  expect(value(await service.sync(root, signal())).items).toHaveLength(3)
})

it('übernimmt nichts, wenn der Abbruch beim Warten auf die Sperre kommt', async () => {
  const { service, remote, listed, list, started, foreign } = setup()
  const stop = new AbortController()
  const checked = deferred<PrReply<PrInspection>>()
  remote.inspect.mockImplementation(() => checked.promise)
  const sync = service.sync(root, stop.signal)
  await started('sync')
  const { revision } = await list()
  const approving = service.change(root, revision, { kind: 'approve', id: 'one', head, base })
  await started('inspect')
  listed.resolve({ value: { items: [foreign], login: 'Kim' } })
  await new Promise((done) => setTimeout(done, 20))
  stop.abort()
  checked.resolve({ reason: 'unavailable' })
  await approving
  expect(await sync).toEqual({ reason: 'cancelled' })
  expect((await list()).items).toHaveLength(2)
})

it('meldet abgebrochene Details als Abbruch, nicht als Ausfall', async () => {
  const { service, remote, started } = setup()
  const details = deferred<PrReply<PrInspection>>()
  remote.inspect.mockReturnValueOnce(details.promise)
  const stop = new AbortController()
  const inspected = service.inspect(root, 'one', stop.signal)
  await started('inspect')
  stop.abort()
  details.resolve({ reason: 'offline' })
  expect(await inspected).toEqual({ reason: 'cancelled' })
})
