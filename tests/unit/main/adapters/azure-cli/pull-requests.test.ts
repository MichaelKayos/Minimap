/** Pull Requests über `az` (azure-devops/06): Argumente je Vorgang und die Antworten nach der Dokumentation. */
import { mkdtempSync, readFileSync, realpathSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { azureCliOn } from '@src/main/adapters/azure-cli'

const system = process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux'
const standIn = join(import.meta.dirname, '../../../../fakes/azure-cli.mjs')
const connection = { organization: 'nordlicht', project: 'Übersicht Süd' }
const signal = new AbortController().signal
vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 })

let home: string
beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-az-pr-')))
})
afterEach(() => rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }))
function client(answers: Record<string, unknown>) {
  const outputs = Object.entries(answers).map(([name, answer]) => [name, { stdout: JSON.stringify(answer) }])
  writeFileSync(join(home, 'az.json'), JSON.stringify(Object.fromEntries(outputs)))
  return azureCliOn(system, {
    home,
    bodyFolder: join(home, 'bodys'),
    program: () => ({ file: process.execPath, before: [standIn] })
  })
}
const calls = (): string[][] => {
  const file = join(home, 'calls.jsonl')
  if (!existsSync(file)) return []
  const lines = readFileSync(file, 'utf8').trim().split('\n')
  return lines.map((line) => (JSON.parse(line) as { args: string[] }).args)
}
const answer = {
  pullRequestId: 12,
  title: 'CSV',
  description: 'x'.repeat(4000),
  status: 'active',
  isDraft: true,
  sourceRefName: 'refs/heads/feature/csv',
  targetRefName: 'refs/heads/main',
  lastMergeSourceCommit: { commitId: 'a', url: '…' },
  lastMergeTargetCommit: { commitId: 'b' },
  lastMergeCommit: { commitId: 'm' },
  createdBy: { id: 'k', displayName: 'Kim', uniqueName: 'kim@example.invalid' },
  reviewers: [{ id: 'r', vote: -5, displayName: 'Rae' }],
  labels: [
    { name: 'stage:design', active: true },
    { name: 'alt', active: false }
  ],
  repository: { id: 'r1', name: 'app', project: { name: 'Übersicht Süd' } }
}
const shown = {
  number: 12,
  title: 'CSV',
  description: answer.description,
  status: 'active',
  draft: true,
  source: 'refs/heads/feature/csv',
  target: 'refs/heads/main',
  head: 'a',
  mergedInto: 'b',
  mergeCommit: 'm',
  author: { id: 'k', name: 'Kim' },
  reviewers: [{ id: 'r', vote: -5 }],
  labels: ['stage:design'],
  repository: 'app',
  repositoryId: 'r1',
  project: 'Übersicht Süd',
  fork: false
}
const end = ['--detect', 'false', '--output', 'json']

it('liest eine Seite und einen einzelnen PR mit voller Beschreibung', async () => {
  const page = { status: 'completed', skip: 100 } as const
  expect(await client({ repos: [answer] }).pullRequests(connection, 'app', page, signal)).toEqual({ value: [shown] })
  expect(await client({ repos: answer }).pullRequest(connection, 12, signal)).toEqual({ value: shown })
  expect(calls()).toEqual([
    [
      ...['repos', 'pr', 'list', '--org=https://dev.azure.com/nordlicht', '--project=Übersicht Süd'],
      ...['--repository=app', '--detect', 'false', '--status=completed', '--top=100', '--skip=100', '--output', 'json']
    ],
    ['repos', 'pr', 'show', '--org=https://dev.azure.com/nordlicht', '--id=12', ...end]
  ])
})
it('sucht offene PRs zwischen zwei Branches und nennt den Stand des Merges', async () => {
  const azure = client({ repos: [{ ...answer, mergeStatus: 'queued' }] })
  const page = { status: 'active', skip: 0, between: { source: 'feature/csv', target: '@main' } } as const
  expect(await azure.pullRequests(connection, 'app', page, signal)).toEqual({
    value: [{ ...shown, mergeStatus: 'queued' }]
  })
  expect(calls()[0]).toEqual(
    expect.arrayContaining(['--source-branch=refs/heads/feature/csv', '--target-branch=refs/heads/@main'])
  )
  const bad = { ...page, between: { source: '-x', target: 'main' } }
  expect(await azure.pullRequests(connection, 'app', bad, signal)).toEqual({ reason: 'unavailable' })
  expect(calls()).toHaveLength(1)
})
it('erkennt einen PR aus einem Fork', async () => {
  const azure = client({ repos: { ...answer, forkSource: { name: 'refs/heads/x', repository: { id: 'f' } } } })
  expect(await azure.pullRequest(connection, 12, signal)).toMatchObject({ value: { fork: true } })
  expect(await client({ repos: { ...answer, forkSource: null } }).pullRequest(connection, 12, signal)).toEqual({
    value: shown
  })
})
it('liest Threads ohne Meldungen des Systems und ohne Gelöschtes', async () => {
  const text = (content: string, more = {}) => ({
    id: 1,
    content,
    commentType: 'text',
    author: { id: 'k', displayName: 'Kim' },
    ...more
  })
  const value = [
    {
      id: 3,
      status: 'active',
      threadContext: null,
      comments: [
        text('weg', { isDeleted: true, parentCommentId: 0 }),
        text('Bitte prüfen', { id: 2, parentCommentId: 1 })
      ]
    },
    {
      id: 4,
      status: 'fixed',
      threadContext: { filePath: '/src/a.ts', rightFileStart: { line: 7, offset: 1 } },
      comments: [text('Fertig', { parentCommentId: 0 })]
    },
    // Der Dienst nennt den gelöschten Anfang nicht mehr.
    { id: 7, threadContext: { filePath: '/b.ts' }, comments: [text('Antwort', { id: 9, parentCommentId: 8 })] },
    { id: 5, comments: [text('Kim hat abgestimmt', { commentType: 'system' })] },
    { id: 6, status: 'active', isDeleted: true, comments: [text('gelöscht')] }
  ]
  const azure = client({ pullRequestThreads: { value } })
  const author = { id: 'k', name: 'Kim' }
  expect(await azure.pullRequestThreads(connection, 'app', 12, signal)).toEqual({
    value: [
      { id: 3, open: true, root: 1, comments: [{ id: 2, author, text: 'Bitte prüfen' }] },
      { id: 4, open: false, root: 1, place: 'src/a.ts:7', comments: [{ id: 1, author, text: 'Fertig' }] },
      { id: 7, open: false, root: 8, place: 'b.ts', comments: [{ id: 9, author, text: 'Antwort' }] }
    ]
  })
  expect(calls()[0]).toEqual([
    ...['devops', 'invoke', '--org=https://dev.azure.com/nordlicht', '--area=git', '--resource=pullRequestThreads'],
    ...['--route-parameters', 'project=Übersicht Süd', 'repositoryId=app', 'pullRequestId=12', '--api-version=7.1'],
    ...end
  ])
})
it('liest Policies, Läufe, externe Status und den letzten Push', async () => {
  const configuration = { isBlocking: true, type: { displayName: 'Build' }, settings: { displayName: 'Pflicht-Build' } }
  const minimum = { isBlocking: false, type: { displayName: 'Minimum number of reviewers' }, settings: { count: 1 } }
  const policies = [
    { status: 'approved', configuration, context: { buildId: 7 } },
    { status: 'queued', configuration: minimum, context: 'anders' }
  ]
  expect(await client({ repos: policies }).pullRequestPolicies(connection, 12, signal)).toEqual({
    value: [
      { name: 'Pflicht-Build', status: 'approved', required: true, runId: 7 },
      { name: 'Minimum number of reviewers', status: 'queued', required: false }
    ]
  })
  const definition = { id: 3, name: 'CI' }
  const build = {
    id: 7,
    definition,
    status: 'completed',
    result: 'succeeded',
    sourceVersion: 'm',
    repository: { id: 'r1' }
  }
  expect(await client({ pipelines: [build] }).pullRequestRuns(connection, 12, signal)).toEqual({
    value: [{ id: 7, pipeline: definition, status: 'completed', result: 'succeeded', commit: 'm', repositoryId: 'r1' }]
  })
  const statuses = [{ id: 1, state: 'succeeded', context: { name: 'gate', genre: 'sonar' }, iterationId: 2 }]
  const azure = client({
    pullRequestStatuses: { value: statuses },
    pullRequestIterations: { value: [{ id: 1 }, { id: 2 }] }
  })
  expect(await azure.pullRequestStatuses(connection, 'app', 12, signal)).toEqual({
    value: [{ id: 1, name: 'sonar/gate', state: 'succeeded', iteration: 2 }]
  })
  expect(await azure.pullRequestIteration(connection, 'app', 12, signal)).toEqual({ value: 2 })
  expect(calls().slice(0, 2)).toEqual([
    ['repos', 'pr', 'policy', 'list', '--org=https://dev.azure.com/nordlicht', '--id=12', '--top=100', ...end],
    [
      ...['pipelines', 'runs', 'list', '--org=https://dev.azure.com/nordlicht', '--project=Übersicht Süd'],
      ...['--branch=refs/pull/12/merge', '--top=1000', '--query-order=QueueTimeDesc', ...end]
    ]
  ])
})
it('nimmt die Spitze genau des genannten Branches', async () => {
  const refs = [
    { name: 'refs/heads/main-alt', objectId: 'a' },
    { name: 'refs/heads/main', objectId: 'b' }
  ]
  expect(await client({ repos: refs }).branchTip(connection, 'app', 'main', signal)).toEqual({ value: 'b' })
  expect(await client({ repos: [] }).branchTip(connection, 'app', 'main', signal)).toEqual({ value: null })
  expect(calls()[0]).toContain('--filter=heads/main')
})
it('liest das Konto ohne Mailadresse', async () => {
  const authenticatedUser = {
    id: 'k',
    providerDisplayName: 'Kim',
    properties: { Account: { $value: 'k@example.invalid' } }
  }
  const azure = client({ connectionData: { authenticatedUser }, projects: { value: [{ id: 'p' }] } })
  expect(await azure.account(connection, signal)).toEqual({ value: { id: 'k', name: 'Kim' } })
  const resource = '--resource=499b84ac-1321-427f-aa17-267ca6975798'
  const rest = (path: string) => [
    'rest',
    '--method=get',
    resource,
    `--url=https://dev.azure.com/nordlicht/_apis/${path}`,
    '--output',
    'json'
  ]
  expect(calls().toSorted()).toEqual([
    rest('connectionData?api-version=7.1-preview'),
    rest('projects?api-version=7.1&$top=1')
  ])
})
it.each([
  ['ohne lesbares Projekt nähme az devops eine andere Anmeldung', { value: [] }],
  ['ohne Antwort zu den Projekten', undefined]
])('nennt kein Konto %s', async (_, projects) => {
  const authenticatedUser = { id: 'k', providerDisplayName: 'Kim' }
  const azure = client({ connectionData: { authenticatedUser }, ...(projects && { projects }) })
  expect(await azure.account(connection, signal)).toEqual({ reason: 'unavailable' })
})
it('ruft mit einem ungültigen Namen von Repository oder Branch nichts auf', async () => {
  const azure = client({ repos: [], pullRequestThreads: { value: [] } })
  const refused = { reason: 'unavailable' }
  for (const name of ['@geheim.txt', 'a/b', 'a\nb', '', ' app']) {
    expect(await azure.pullRequests(connection, name, { status: 'active', skip: 0 }, signal)).toEqual(refused)
    expect(await azure.pullRequestThreads(connection, name, 1, signal)).toEqual(refused)
    expect(await azure.branchTip(connection, name, 'main', signal)).toEqual(refused)
  }
  expect(await azure.branchTip(connection, 'app', '../main', signal)).toEqual(refused)
  expect(calls()).toEqual([])
})
