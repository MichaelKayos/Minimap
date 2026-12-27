/**
 * Die Sperren vor einem Merge, je Sperre derselbe Test für GitHub und Azure DevOps (azure-devops/11): vom Dienst der
 * Pull Requests bis zum Aufruf, der schreibt. Gefälscht sind nur `gh`, `az` und Git.
 */
import { describe, expect, it, vi } from 'vitest'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { createPullRequestGit } from '@src/main/adapters/git-cli/pr-git'
import { createGitHubClient } from '@src/main/adapters/github-cli'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { createAzurePullRequests } from '@src/main/azure-devops'
import { createPullRequests, sourcePlatform } from '@src/main/pull-requests'
import { loadState, saveState } from '@src/main/pull-requests/state'
import { createWorkContexts } from '@src/main/work-contexts'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { PrAction } from '@src/shared/pull-requests'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeAzureDevOps, fakeAzureWrites } from '@tests/fakes/azure-devops'
import { fakeGit } from '@tests/fakes/git'
import { memoryFiles } from '@tests/fakes/memory-files'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { ok } from '../pull-requests/repo'

const root = absolutePath('/test')
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const other = 'c'.repeat(40)
const date = '2026-01-02T03:04:05Z'
type Kind = 'github' | 'azure-devops'
/** Was die Plattform gerade hat. */
interface Remote {
  head: string
  base: string
  draft: boolean
  labels: string[]
  checks: 'passed' | 'failed' | 'none'
  account: string
}

function github(at: Remote) {
  const repository = 'nordlicht/app'
  const merged = vi.fn()
  const entry = () => ({
    ...{ number: 12, title: 'CSV', body: 'Text', state: 'open', merged_at: null, user: { login: 'Alex' } },
    ...{ comments: 0, review_comments: 0, commits: 1, changed_files: 1, additions: 1, deletions: 0 },
    draft: at.draft,
    labels: at.labels.map((name) => ({ name })),
    head: { sha: at.head, ref: 'feature/csv', repo: { full_name: repository } },
    base: { sha: at.base, ref: 'main', repo: { full_name: repository } }
  })
  const run = () => ({
    ...{ id: 1, name: 'CI', status: 'completed', head_sha: at.head, started_at: date, completed_at: date },
    conclusion: at.checks === 'passed' ? 'success' : 'failure'
  })
  const runs = () => (at.checks === 'none' ? [] : [run()])
  /** Die Antwort zum ersten Muster, auf das der Pfad passt. */
  const answers: [RegExp, () => unknown][] = [
    [/^user$/, () => ({ login: at.account })],
    [/\/pulls\?/, () => [entry()]],
    [/\/pulls\/12$/, entry],
    [/\/merge$/, () => (merged(), { merged: true })],
    [/\/check-runs/, () => ({ total_count: runs().length, check_runs: runs() })],
    [/\/status\?/, () => ({ sha: at.head, total_count: 0, statuses: [] })],
    [/\/files/, () => [{ filename: 'a', patch: '@@ -0,0 +1 @@\n+neu', additions: 1, deletions: 0 }]],
    [/\/commits\?/, () => [{ sha: at.head, commit: { message: 'CSV' } }]]
  ]
  const client = createGitHubClient(
    async ([, , , path = '']) => answers.find(([pattern]) => pattern.test(path))?.[1]() ?? []
  )
  return { url: 'https://github.com/nordlicht/app.git', client, merged, other: undefined }
}

function azureDevOps(at: Remote) {
  const azure = fakeAzureDevOps()
  const writes = fakeAzureWrites()
  const connection = { organization: 'nordlicht', project: 'App' }
  const url = 'https://dev.azure.com/nordlicht/App/_git/app'
  const row = () => ({
    ...{ number: 12, title: 'CSV', description: 'Text', status: 'active' as const, mergeStatus: 'succeeded' },
    ...{ source: 'refs/heads/feature/csv', target: 'refs/heads/main', repository: 'app', project: 'App', fork: false },
    ...{ head: at.head, draft: at.draft, labels: at.labels, author: { id: 'andere', name: 'Alex' }, reviewers: [] }
  })
  const none = async () => ({ value: [] })
  azure.pullRequests.mockImplementation(async (_at, _name, { status }) => ({
    value: status === 'active' ? [row()] : []
  }))
  azure.pullRequest.mockImplementation(async () => ({ value: row() }))
  azure.pullRequestThreads.mockImplementation(none)
  azure.pullRequestRuns.mockImplementation(none)
  azure.pullRequestStatuses.mockImplementation(none)
  azure.pullRequestPolicies.mockImplementation(async () => {
    const status = at.checks === 'passed' ? 'approved' : 'rejected'
    return { value: at.checks === 'none' ? [] : [{ name: 'CI', status, required: true }] }
  })
  azure.branchTip.mockImplementation(async (_at, _name, branch) => ({ value: branch === 'main' ? at.base : at.head }))
  azure.account.mockImplementation(async () => ({ value: { id: at.account, name: at.account } }))
  const merged = vi.fn()
  writes.complete.mockImplementation(async () => (merged(), { value: { ...row(), status: 'completed' } }))
  const source = createAzurePullRequests({
    azure,
    writes,
    readOrigin: async () => url,
    confirmed: async () => ({ connection })
  })
  const client = createGitHubClient(async () => undefined)
  return { url, client, merged, other: (env: string) => sourcePlatform(() => source, env as AbsolutePath) }
}

async function setup(kind: Kind) {
  const at: Remote = { head, base, draft: false, labels: [], checks: 'passed', account: 'Kim' }
  const { url, client, merged, other: added } = kind === 'github' ? github(at) : azureDevOps(at)
  const runGit = async (args: readonly string[]) => ({
    exitCode: 0,
    stdout: args.includes('get-url') ? url : args.includes('diff') ? '+neu' : 'aaaaaaa CSV',
    stderr: ''
  })
  const workContexts = createWorkContexts(memoryWorkContextStore(), nodeGitFiles)
  workContexts.projectId = async () => ({ value: 'project' })
  const { appData } = memoryAppData()
  const prProfile = jsonPullRequests(appData)
  const service = createPullRequests({
    git: fakeGit(),
    files: memoryFiles({}),
    workContexts,
    prProfile,
    workflows: jsonWorkflows(appData),
    ports: { pullRequestGit: createPullRequestGit({ runGit }, client, added) }
  })
  const sync = async () => ok(await service.sync(root, new AbortController().signal))
  const id = (await sync()).items[0]!.id
  const change = async (action: PrAction) => service.change(root, ok(await service.list(root)).revision, action)
  const inspected = ok(await service.inspect(root, id))
  const approve = async () => ok(await change({ kind: 'approve', id, head, base }))
  const { repository, login, account } = inspected
  const merge = (more = {}) => {
    const confirmed = { ...(repository && { repository }), ...(login && { login }), ...(account && { account }) }
    return change({ kind: 'merge', id, head, base, strategy: 'squash', ...confirmed, ...more })
  }
  /** Freigabe und offener Befund zugleich: Eine Kopplung bringt die Befunde des anderen Eintrags in einen freigegebenen PR. */
  const approveInProfile = () => {
    const state = loadState(prProfile, 'project')!
    state.personal[id]!.approval = head + ':' + base
    expect(saveState(prProfile, 'project', state)).toBe(true)
  }
  return { at, id, merged, sync, change, approve, approveInProfile, merge }
}

describe.each(['github', 'azure-devops'] as const)('Merge bei %s', (kind) => {
  it('geht mit Freigabe des genannten Commits und bestandenen Checks', async () => {
    const { merged, approve, merge } = await setup(kind)
    await approve()
    expect(ok(await merge()).items[0]).toMatchObject({ merged: true, platform: { kind } })
    expect(merged).toHaveBeenCalledOnce()
  })
  it('geht nicht ohne Freigabe oder mit der eines anderen Commits', async () => {
    const { merged, approve, merge } = await setup(kind)
    expect(await merge()).toEqual({ reason: 'unapproved' })
    await approve()
    expect(await merge({ head: other })).toEqual({ reason: 'unapproved' })
    expect(await merge({ base: other })).toEqual({ reason: 'unapproved' })
    expect(merged).not.toHaveBeenCalled()
  })
  it('geht nicht mit offenem Befund', async () => {
    const { id, merged, change, approve, merge } = await setup(kind)
    await approve()
    ok(await change({ kind: 'note', id, head, text: 'Falsch' }))
    expect(await merge()).toEqual({ reason: 'unapproved' })
    expect(merged).not.toHaveBeenCalled()
  })
  it('geht nicht mit offenem Befund neben einer Freigabe, erst wenn er erledigt ist', async () => {
    const { id, merged, change, approveInProfile, merge } = await setup(kind)
    ok(await change({ kind: 'note', id, head, text: 'Falsch' }))
    approveInProfile()
    expect(await merge()).toEqual({ reason: 'unapproved' })
    expect(merged).not.toHaveBeenCalled()
    ok(await change({ kind: 'resolve', id, index: 0 }))
    approveInProfile()
    ok(await merge())
    expect(merged).toHaveBeenCalledOnce()
  })
  it('geht nicht mit einem bekannten Blocker', async () => {
    const { at, merged, sync, approve, merge } = await setup(kind)
    await approve()
    at.labels = ['blocked']
    expect((await sync()).items[0]?.blockers).toEqual(['blocked'])
    // Beim Dienst ist er schon weg: Hier hält ihn nur, was Minimap zuletzt gelesen und gezeigt hat.
    at.labels = []
    expect(await merge()).toEqual({ reason: 'blocked' })
    expect(merged).not.toHaveBeenCalled()
  })
  it.each<[string, Partial<Remote>, string]>([
    ['zum Entwurf geworden', { draft: true }, 'blocked'],
    ['mit einem Blocker, den die Liste noch nicht kennt', { labels: ['blocked'] }, 'blocked'],
    ['mit gescheitertem Check', { checks: 'failed' }, 'blocked'],
    ['ohne einen einzigen Check', { checks: 'none' }, 'blocked'],
    ['mit weitergewandertem Head', { head: other }, 'stale'],
    ['mit weitergewandertem Ziel', { base: other }, 'stale'],
    ['mit einem anderen angemeldeten Konto', { account: 'Eve' }, 'forbidden']
  ])('geht nach der Freigabe nicht mehr: %s', async (_name, now, reason) => {
    const { at, merged, approve, merge } = await setup(kind)
    await approve()
    Object.assign(at, now)
    expect(await merge()).toEqual({ reason })
    expect(merged).not.toHaveBeenCalled()
  })
})
