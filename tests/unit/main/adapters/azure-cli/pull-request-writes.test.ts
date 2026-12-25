/** Schreiben an Pull Requests über `az rest` (azure-devops/10 und 11): Argumente, Body und wann der Ausgang unbekannt ist. */
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { azureCliPorts } from '@src/main/adapters/azure-cli/ports'
import type { AzureCliOptions } from '@src/main/adapters/azure-cli'
import type { AzurePullRequestWrites } from '@src/main/ports/azure-pull-request-writes'

const system = process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux'
const standIn = join(import.meta.dirname, '../../../../fakes/azure-cli.mjs')
const at = { connection: { organization: 'nordlicht', project: 'Übersicht Süd' }, repository: 'app & co', number: 12 }
const PULL =
  'https://dev.azure.com/nordlicht/%C3%9Cbersicht%20S%C3%BCd/_apis/git/repositories/app%20%26%20co/pullRequests/12'
const never = () => new AbortController().signal
vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 })

let home: string
beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-az-write-')))
})
afterEach(() => rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }))

const appFiles = { file: (name: string) => join(home, 'daten', name) }
function client(answers: Record<string, object>, options: Partial<AzureCliOptions> = {}): AzurePullRequestWrites {
  writeFileSync(join(home, 'az.json'), JSON.stringify(answers))
  const program = () => ({ file: process.execPath, before: [standIn] })
  return azureCliPorts(system, { home, program, ...options }).azurePullRequestWrites(appFiles)
}
interface Call {
  args: string[]
  body?: unknown
}
const calls = (): Call[] => {
  const file = join(home, 'calls.jsonl')
  if (!existsSync(file)) return []
  const lines = readFileSync(file, 'utf8').trim().split('\n')
  return lines.map((line) => {
    const { args, body } = JSON.parse(line) as Call
    return { args, body }
  })
}
const head = 'a'.repeat(40)
const pullRequest = {
  pullRequestId: 12,
  title: 'CSV',
  status: 'completed',
  sourceRefName: 'refs/heads/feature/csv',
  targetRefName: 'refs/heads/main',
  lastMergeSourceCommit: { commitId: head },
  createdBy: { id: 'k', displayName: 'Kim' },
  repository: { name: 'app & co' }
}
const json = (value: unknown) => ({ stdout: JSON.stringify(value) })
const author = { id: 'k', displayName: 'Kim', uniqueName: 'kim@example.invalid' }
const thread = (content: string) =>
  json({ id: 5, status: 'active', comments: [{ id: 1, parentCommentId: 0, content, commentType: 'text', author }] })
const answer = (content: string, parentCommentId = 1) =>
  json({ id: 2, parentCommentId, content, commentType: 'text', author })
const args = (method: string, path: string) => [
  ...['rest', `--method=${method}`, '--resource=499b84ac-1321-427f-aa17-267ca6975798'],
  `--url=${PULL}${path}?api-version=7.1`,
  expect.stringMatching(/^--body=@.*[\\/]daten[\\/]azure-devops[\\/][\w-]+\.json$/),
  ...['--output', 'json']
]

describe('Schreiben an Pull Requests über az rest', () => {
  it('bietet genau diese Vorgänge', () => {
    expect(Object.keys(client({}))).toEqual(['comment', 'reply', 'describe', 'create', 'complete'])
  })
  it('schreibt mit genau diesen Argumenten; der Text steht nur in der Datei, und die ist danach weg', async () => {
    const text = 'Grüße\r\n"zitiert" & $HOME'
    const writes = client({
      threads: thread(text),
      comments: answer(text, 3),
      pullRequests: json({ pullRequestId: 12, description: text, title: 'CSV' })
    })
    expect(await writes.comment(at, text, never())).toEqual({ value: { author: 'k', text } })
    expect(await writes.reply(at, { thread: 5, parent: 3 }, text, never())).toEqual({ value: { author: 'k', text } })
    expect(await writes.describe(at, text, never())).toEqual({ value: text })
    expect(calls()).toEqual([
      {
        args: args('post', '/threads'),
        body: { comments: [{ parentCommentId: 0, content: text, commentType: 1 }], status: 1 }
      },
      { args: args('post', '/threads/5/comments'), body: { content: text, parentCommentId: 3, commentType: 1 } },
      { args: args('patch', ''), body: { description: text } }
    ])
    expect(JSON.stringify(calls().map((call) => call.args))).not.toContain('zitiert')
    expect(readdirSync(join(home, 'daten', 'azure-devops'))).toEqual([])
  })
  it('legt einen Entwurf an: genau diese Argumente und dieser Body', async () => {
    const draft = { ...pullRequest, isDraft: true, status: 'active' }
    const writes = client({ pullRequests: json(draft) })
    const { number: _number, ...place } = at
    const input = { source: 'feature/csv', target: 'main', title: '@geheim.txt', description: 'Grüße "du"' }
    expect(await writes.create(place, input, never())).toMatchObject({ value: { number: 12, draft: true, head } })
    expect(calls()).toEqual([
      {
        args: args('post', '').map((arg) =>
          typeof arg === 'string' ? arg.replace('/pullRequests/12', '/pullRequests') : arg
        ),
        body: {
          sourceRefName: 'refs/heads/feature/csv',
          targetRefName: 'refs/heads/main',
          title: '@geheim.txt',
          description: 'Grüße "du"',
          isDraft: true
        }
      }
    ])
  })
  it.each([
    ['squash', 'squash'],
    ['merge', 'noFastForward']
  ] as const)('schließt mit „%s“ nur den bestätigten Commit ab und umgeht nichts', async (strategy, mergeStrategy) => {
    const writes = client({ pullRequests: json({ ...pullRequest, status: 'active', mergeStatus: 'queued' }) })
    expect(await writes.complete(at, { head, strategy }, never())).toMatchObject({
      value: { status: 'active', mergeStatus: 'queued' }
    })
    expect(calls()).toEqual([
      {
        args: args('patch', ''),
        body: {
          status: 'completed',
          lastMergeSourceCommit: { commitId: head },
          completionOptions: {
            mergeStrategy,
            bypassPolicy: false,
            deleteSourceBranch: false,
            transitionWorkItems: false
          }
        }
      }
    ])
  })
  it('ruft beim Anlegen und Abschließen mit ungültigen Angaben nichts auf', async () => {
    const writes = client({ pullRequests: json(pullRequest) })
    const input = { source: 'feature/csv', target: 'main', title: 'CSV', description: '' }
    for (const bad of [{ source: '../x' }, { target: '' }, { source: '-f' }])
      expect(await writes.create(at, { ...input, ...bad }, never())).toEqual({ reason: 'unavailable' })
    expect(await writes.create({ ...at, repository: 'a/b' }, input, never())).toEqual({ reason: 'unavailable' })
    for (const wrong of ['', 'main', head + '0'.repeat(30)])
      expect(await writes.complete(at, { head: wrong, strategy: 'squash' }, never())).toEqual({ reason: 'unavailable' })
    expect(calls()).toEqual([])
  })
  it('wartet nicht auf lesende Aufrufe, auch wenn alle Plätze belegt sind und mehr warten', async () => {
    writeFileSync(join(home, 'az.json'), JSON.stringify({ repos: { hang: true }, threads: thread('Hallo') }))
    const program = () => ({ file: process.execPath, before: [standIn] })
    const ports = azureCliPorts(system, { home, program })
    const stop = new AbortController()
    const { connection } = at
    const reads = [1, 2, 3].map((number) => ports.azureDevOps(appFiles).pullRequest(connection, number, stop.signal))
    try {
      await vi.waitFor(() => expect(calls()).toHaveLength(2), { timeout: 20_000, interval: 50 })
      const late = new Promise((resolve) => setTimeout(resolve, 20_000, 'wartet'))
      const written = ports.azurePullRequestWrites(appFiles).comment(at, 'Hallo', stop.signal)
      expect(await Promise.race([written, late])).toEqual({ value: { author: 'k', text: 'Hallo' } })
    } finally {
      stop.abort()
      await Promise.all(reads)
    }
  })
  it('lässt einen Text, der mit @ und einer vorhandenen Datei beginnt, Text bleiben', async () => {
    const file = join(home, 'geheim.txt')
    writeFileSync(file, 'beispielwert-4711')
    const text = `@${file}`
    const writes = client({
      threads: thread(text),
      comments: answer(text),
      pullRequests: json({ pullRequestId: 12, description: text })
    })
    expect(await writes.comment(at, text, never())).toEqual({ value: { author: 'k', text } })
    expect(await writes.reply(at, { thread: 5, parent: 1 }, text, never())).toHaveProperty('value')
    expect(await writes.describe(at, text, never())).toEqual({ value: text })
    expect(calls().map(({ body }) => body)).toEqual([
      expect.objectContaining({ comments: [expect.objectContaining({ content: text })] }),
      expect.objectContaining({ content: text }),
      { description: text }
    ])
    expect(JSON.stringify(calls())).not.toContain('beispielwert-4711')
    expect(calls().flatMap((call) => call.args.filter((arg) => arg.includes('geheim')))).toEqual([])
  })
  it('ruft mit einem ungültigen Namen oder einer ungültigen Zahl nichts auf', async () => {
    const writes = client({ threads: thread('Text'), comments: answer('Text') })
    const { connection } = at
    for (const bad of [
      { ...at, repository: '@geheim.txt' },
      { ...at, repository: '..' },
      { ...at, repository: 'a/b' },
      { ...at, connection: { ...connection, organization: 'evil.example' } },
      { ...at, connection: { ...connection, project: '../x' } },
      { ...at, number: 0 },
      { ...at, number: 1.5 },
      { ...at, number: Number.MAX_SAFE_INTEGER + 1 }
    ])
      expect(await writes.comment(bad, 'Text', never())).toEqual({ reason: 'unavailable' })
    for (const to of [
      { thread: 0, parent: 1 },
      { thread: 5, parent: -1 }
    ])
      expect(await writes.reply(at, to, 'Text', never())).toEqual({ reason: 'unavailable' })
    expect(calls()).toEqual([])
  })
})

describe('Ausgang eines Schreibens', () => {
  const failed = (stderr: string) => ({ threads: { stderr, exitCode: 1 } })
  const missing = '{"$id":"1","message":"…","typeKey":"CommentThreadNotFoundException"}'
  it.each([
    ['ERROR: Bad Request({"message":"zu lang"})', 'unavailable'],
    ['ERROR: Unauthorized({})', 'signed-out'],
    ['ERROR: Forbidden({"typeKey":"GitNeedsPermissionException"})', 'not-found-or-denied'],
    ['ERROR: Not Found({})', 'not-found-or-denied'],
    ['ERROR: Conflict({})', 'unavailable'],
    [`ERROR: Internal Server Error(${missing})`, 'not-found-or-denied'],
    ["ERROR: Please run 'az login' to setup account.", 'signed-out'],
    ['ERROR: Internal Server Error({"message":"Please run az login"})', 'maybe-written'],
    ['ERROR: Request Timeout({})', 'maybe-written'],
    ['ERROR: Bad Gateway(<html>Not Found(</html>)', 'maybe-written'],
    ["ERROR: HTTPSConnectionPool(host='dev.azure.com'): Read timed out.", 'maybe-written'],
    ["ERROR: ('Connection aborted.', ConnectionResetError(10054))", 'maybe-written'],
    ['', 'maybe-written']
  ])('„%s“ heißt %s', async (stderr, reason) => {
    expect(await client(failed(stderr)).comment(at, 'Text', never())).toEqual({ reason })
  })
  it.each([
    ['GitPullRequestExistsException', 'exists'],
    ['GitPullRequestStaleException', 'stale'],
    ['GitPullRequestDraftCannotCompleteException', 'blocked'],
    ['GitPullRequestUpdateRejectedByPolicyException', 'blocked']
  ])('eine Ablehnung mit %s heißt beim Anlegen und Abschließen %s, bei jedem Status', async (typeKey, reason) => {
    for (const status of ['Conflict', 'Bad Request', 'Internal Server Error']) {
      const stderr = `ERROR: ${status}(${JSON.stringify({ message: '…', typeKey })})`
      const writes = client({ pullRequests: { stderr, exitCode: 1 } })
      const input = { source: 'feature/csv', target: 'main', title: 'CSV', description: '' }
      expect(await writes.create(at, input, never())).toEqual({ reason })
      expect(await writes.complete(at, { head, strategy: 'squash' }, never())).toEqual({ reason })
    }
  })
  it('ist auch beim Anlegen und Abschließen ohne verwertbare Antwort unbekannt', async () => {
    const input = { source: 'feature/csv', target: 'main', title: 'CSV', description: '' }
    for (const answer of [
      { stdout: '{}' },
      { stdout: JSON.stringify({ ...pullRequest, status: 'neu' }) },
      { stderr: 'ERROR: Bad Gateway("typeKey":"Anderes")', exitCode: 1 },
      { stderr: '"typeKey":"GitPullRequestExistsException"', exitCode: 1 }
    ]) {
      const writes = client({ pullRequests: answer })
      expect(await writes.create(at, input, never())).toEqual({ reason: 'maybe-written' })
      expect(await writes.complete(at, { head, strategy: 'squash' }, never())).toEqual({ reason: 'maybe-written' })
    }
    const other = client({ pullRequests: json({ ...pullRequest, pullRequestId: 13 }) })
    expect(await other.complete(at, { head, strategy: 'squash' }, never())).toEqual({ reason: 'maybe-written' })
  })
  it('ist bei einer unlesbaren oder unerwarteten Antwort unbekannt', async () => {
    for (const stdout of ['', '<html>', '{}', '{"id":5,"comments":[]}'])
      expect(await client({ threads: { stdout } }).comment(at, 'Text', never())).toEqual({ reason: 'maybe-written' })
    const other = client({ comments: answer('Text', 9), pullRequests: json({ pullRequestId: 13, description: 'x' }) })
    expect(await other.reply(at, { thread: 5, parent: 1 }, 'Text', never())).toEqual({ reason: 'maybe-written' })
    expect(await other.describe(at, 'x', never())).toEqual({ reason: 'maybe-written' })
  })
  it('ist nach der Zeitgrenze und nach einem Abbruch mittendrin unbekannt', async () => {
    const slow = client({ threads: { hang: true } }, { timeoutMs: 3_000 })
    expect(await slow.comment(at, 'Text', never())).toEqual({ reason: 'maybe-written' })
    rmSync(join(home, 'child.pid'))
    const controller = new AbortController()
    const running = client({ threads: { hang: true } }).comment(at, 'Text', controller.signal)
    await vi.waitFor(() => expect(existsSync(join(home, 'child.pid'))).toBe(true), { timeout: 30_000 })
    controller.abort()
    expect(await running).toEqual({ reason: 'maybe-written' })
  })
  it('ist bei einem Abbruch vor dem Start und ohne az bekannt: nichts geschrieben', async () => {
    expect(await client({}).comment(at, 'Text', AbortSignal.abort())).toEqual({ reason: 'cancelled' })
    const none = client({}, { program: () => undefined })
    expect(await none.comment(at, 'Text', never())).toEqual({ reason: 'program-missing' })
    const absent = client({}, { program: () => ({ file: join(home, 'fehlt.exe'), before: [] }) })
    expect(await absent.comment(at, 'Text', never())).toEqual({ reason: 'program-missing' })
    expect(calls()).toEqual([])
  })
})
