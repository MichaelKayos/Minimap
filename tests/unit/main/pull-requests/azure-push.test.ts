/** Push des Branches vor dem Veröffentlichen bei Azure DevOps (azure-devops/11): wie bei GitHub, Git ist gefälscht. */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createGitHubClient } from '@src/main/adapters/github-cli'
import { createPullRequestGit } from '@src/main/adapters/git-cli/pr-git'
import type { PullRequestPlatform } from '@src/main/ports/pull-request-platform'
import { sourcePlatform } from '@src/main/pull-requests'
import { newRecord } from '@src/main/pull-requests/records'
import type { AbsolutePath } from '@src/shared/brands'
import type { ImplOf } from '@src/shared/capabilities'

type Source = ImplOf<'pull-request-source', 'main'>
const URL = 'https://dev.azure.com/nordlicht/App/_git/app'
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const input = { title: 'CSV', description: 'x'.repeat(4000), branch: 'feature/csv', base: 'main', tickets: [] }
const pr = newRecord('lokal', { ...input, contextId: 'work' })
const action = { id: 'lokal', head, base, repository: 'nordlicht/App/app', login: 'Kim', account: 'ich' }

let folder: string
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'azure-push-check-'))
})
afterEach(() => rm(folder, { recursive: true, force: true }))

function setup() {
  const status = { pushURL: URL, failed: false }
  const pushes = vi.fn<(args: readonly string[]) => void>()
  function read(args: readonly string[]) {
    if (args.includes('get-url')) return args.includes('--push') ? status.pushURL : URL
    if (args.includes('worktree')) return 'worktree ' + folder + '\nHEAD ' + base + '\nbranch refs/heads/main\n\n'
    if (args.includes('--verify')) return args.at(-1)?.startsWith('refs/heads/main') ? base : head
    if (args.includes('log')) return 'aaaaaaa CSV'
    return args.includes('rev-parse') ? folder : ''
  }
  const runGit = async (args: readonly string[]) => {
    if (args.includes('push')) pushes(args)
    if (args.includes('push') && status.failed) return { reason: 'failed' } as const
    return { exitCode: 0, stdout: read(args), stderr: '' }
  }
  const unused = async () => ({ reason: 'unavailable' }) as const
  const source = {
    list: unused,
    inspect: unused,
    pair: unused,
    interact: unused,
    account: vi.fn<Source['account']>(async () => ({ value: { login: 'Kim', account: 'ich' } })),
    publish: vi.fn<Source['publish']>(unused),
    merge: vi.fn<Source['merge']>(unused),
    cancel: async () => ({ value: undefined })
  } satisfies Source
  const provided: { source: Source | undefined } = { source }
  const gh = vi.fn(async () => undefined)
  const other = (env: string): PullRequestPlatform => sourcePlatform(() => provided.source, env as AbsolutePath)
  const port = createPullRequestGit({ runGit }, createGitHubClient(gh)).withPlatform!(other)
  const push = (item = pr, more = {}) => port.run(folder, item, { ...action, kind: 'push', ...more })
  const publish = (item = pr) => port.run(folder, item, { ...action, kind: 'publish' })
  return { status, pushes, source, provided, gh, port, push, publish }
}

it('pusht nur den bestätigten Commit nach origin; GitHub wird nicht gefragt', async () => {
  const { pushes, gh, push } = setup()
  expect(await push()).toEqual({ value: pr })
  expect(pushes).toHaveBeenCalledOnce()
  expect(pushes.mock.calls[0]?.[0].slice(-3)).toEqual(['--', URL, head + ':refs/heads/feature/csv'])
  expect(gh).not.toHaveBeenCalled()
})
it('schreibt bei fremder Push-Adresse oder fremdem Repository nichts', async () => {
  const { status, pushes, source, push } = setup()
  status.pushURL = 'https://dev.azure.com/anders/App/_git/app'
  expect(await push()).toEqual({ reason: 'forbidden' })
  status.pushURL = URL
  expect(await push(pr, { repository: 'nordlicht/App/anderes' })).toEqual({ reason: 'forbidden' })
  expect(pushes).not.toHaveBeenCalled()
  expect(source.publish).not.toHaveBeenCalled()
})
it('vergleicht das Konto über seine Kennung und nennt, warum es fehlt', async () => {
  const { pushes, source, provided, push } = setup()
  source.account.mockResolvedValueOnce({ value: { login: 'Kim', account: 'jemand' } })
  expect(await push()).toEqual({ reason: 'forbidden' })
  const { account: _account, ...unnamed } = action
  expect(await push(pr, { account: undefined, ...unnamed })).toEqual({ reason: 'forbidden' })
  source.account.mockResolvedValueOnce({ reason: 'signed-out' })
  expect(await push()).toEqual({ reason: 'signed-out' })
  provided.source = undefined
  expect(await push()).toEqual({ reason: 'switched-off' })
  expect(pushes).not.toHaveBeenCalled()
})
it('nennt zu lange Texte vor dem Push und vor dem Anlegen', async () => {
  const { pushes, source, push, publish } = setup()
  const long = { ...pr, description: 'x'.repeat(4001) }
  expect(await push(long)).toEqual({ reason: 'too-long' })
  expect(await publish(long)).toEqual({ reason: 'too-long' })
  const titled = { ...pr, title: 'x'.repeat(401) }
  expect(await push(titled)).toEqual({ reason: 'title-too-long' })
  expect(await publish(titled)).toEqual({ reason: 'title-too-long' })
  expect(pushes).not.toHaveBeenCalled()
  expect(source.account).not.toHaveBeenCalled()
  expect(source.publish).not.toHaveBeenCalled()
})
it('nennt für einen unveröffentlichten PR Konto und Kennung', async () => {
  const { source, port } = setup()
  expect(await port.inspect(folder, pr)).toMatchObject({ value: { login: 'Kim', account: 'ich' } })
  source.account.mockResolvedValueOnce({ reason: 'signed-out' })
  expect(await port.inspect(folder, pr)).not.toHaveProperty('value.login')
})
it('behält den lokalen Vergleich ohne Konto, wenn dessen Abruf wirft oder abgebrochen wird', async () => {
  const { source, port } = setup()
  const compared = await port.local!(folder, pr)
  expect(compared).toMatchObject({ value: { head, base } })
  source.account.mockRejectedValueOnce(new Error('weg'))
  expect(await port.inspect(folder, pr)).toEqual(compared)
  const cancelled = vi.fn()
  source.cancel = async () => (cancelled(), { value: undefined })
  source.account.mockImplementationOnce(async () => {
    stop.abort()
    return { reason: 'cancelled' }
  })
  const stop = new AbortController()
  expect(await port.inspect(folder, pr, stop.signal)).toEqual(compared)
  expect(cancelled).toHaveBeenCalledOnce()
})
it('mergt einen gekoppelten PR nie über die Plattform eines anderen origin', async () => {
  const { source, gh, port } = setup()
  const github = { kind: 'github', repository: action.repository, number: 12, url: '', head } as const
  const paired = { ...pr, platform: { ...github, draft: false, labels: [], author: '' } }
  expect(await port.run(folder, paired, { ...action, kind: 'merge' })).toEqual({ reason: 'stale' })
  expect(source.merge).not.toHaveBeenCalled()
  expect(gh).not.toHaveBeenCalled()
})
