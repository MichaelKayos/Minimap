import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { describe, it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { PrAction, PrInspection, PrResult, PullRequest } from '@src/shared/pull-requests'
import type { PullRequestGit } from '@src/main/ports/pull-request-git'
import { createPullRequests } from '@src/main/pull-requests'
import { newRecord, writeRecord } from '@src/main/pull-requests/records'
import { createWorkContexts } from '@src/main/work-contexts'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { memoryFiles } from '@tests/fakes/memory-files'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeGit } from '@tests/fakes/git'

const root = absolutePath('/test')
const id = 'pr-csv'
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const draft = {
  contextId: 'work',
  title: 'CSV',
  description: 'Export',
  branch: 'feature/csv',
  base: 'main',
  tickets: []
}
const info: PrInspection = { head, base, dirty: false, diff: 'Änderung', commits: ['a'], checks: [], comments: [] }
const approve = { kind: 'approve', head, base, id } as const
const merge = { kind: 'merge', head, base, id } as const
const github = {
  repository: 'user/repo',
  number: 42,
  url: 'https://github.com/user/repo/pull/42',
  draft: false,
  author: 'ann',
  labels: [],
  head
}
const pair = { kind: 'remote', id, request: { op: 'pair', ...github, base } } as const
function value<T>(reply: PrResult<T>) {
  if ('reason' in reply) throw Error(reply.reason)
  return reply.value
}

function setup(overrides: Partial<PullRequest> = {}) {
  const pr = { ...newRecord(id, draft), ...overrides }
  const files = memoryFiles({ ['.minimap/pull-requests/' + id + '.md']: writeRecord(pr) })
  const git = fakeGit()
  git.workflow.listWorktrees = async () => ({
    value: 'worktree /test\nHEAD ' + head + '\nbranch refs/heads/feature/csv\n\n'
  })
  git.nativeFolders.list = async () => ({ value: [{ path: root, key: 'key', busy: false }] })
  const dispose = vi.fn()
  git.nativeFolders.claimWriter = async () => ({ value: { dispose } })
  const workContexts = createWorkContexts(memoryWorkContextStore(), nodeGitFiles)
  workContexts.projectId = async () => ({ value: 'project' })
  const { appData } = memoryAppData()
  const remote: PullRequestGit = {
    inspect: async () => ({ value: { ...info } }),
    sync: async () => ({ value: { login: 'ann', items: [{ ...pr, github, id: 'foreign', local: false }] } }),
    interact: async (_root, item, req) => ({ value: { ...item, github: req.op === 'unpair' ? null : github } }),
    run: async (_root, item, action) => ({ value: action.kind === 'publish' ? { ...item, github } : item })
  }
  const parts = {
    git,
    files,
    workContexts,
    prProfile: jsonPullRequests(appData),
    workflows: jsonWorkflows(appData),
    ports: { pullRequestGit: remote }
  }
  const service = createPullRequests(parts)
  const change = async (action: PrAction) => service.change(root, value(await service.list(root)).revision, action)
  const perform = async (action: PrAction) => value(await change(action)).items[0]!
  return { pr, parts, remote, git, dispose, service, change, perform }
}

describe('PR-Aktionen an der Projektgrenze', () => {
  it('merkt nur die bestätigten Ticketpfade, unabhängig von späterer Erweiterung und Neustart', async () => {
    const a = 'planung/export/issues/01-csv.md'
    const b = 'planung/export/issues/02-neu.md'
    const { parts, change, perform } = setup({ tickets: [a] })
    expect((await perform({ kind: 'schedule', id, tickets: [a] })).scheduledTickets).toEqual([a])
    expect(await change({ kind: 'schedule', id, tickets: [b] })).toEqual({ reason: 'invalid' })
    await perform({ kind: 'edit', id, title: 'Export', description: 'Neu', tickets: [a, b] })
    const reopened = value(await createPullRequests(parts).list(root)).items[0]!
    expect(reopened.tickets).toEqual([a, b])
    expect(reopened.scheduledTickets).toEqual([a])
    expect((await perform({ kind: 'schedule', id, tickets: [] })).scheduledTickets).toEqual([])
    expect((await perform({ kind: 'schedule', id, tickets: [b] })).scheduledTickets).toEqual([b])
    expect((await perform({ kind: 'assign', id, contextId: null })).scheduledTickets).toEqual([])
  })
  it('bewahrt Entwurf, Verlauf und ausgewählte Tickets getrennt von einer neuen Stufe', async () => {
    const { perform, change } = setup()
    const tickets = ['.scratch/example/issues/01-csv.md']
    expect((await perform({ kind: 'edit', id, title: 'Umbenannt', description: 'Neu', tickets })).tickets).toEqual(
      tickets
    )
    expect((await perform({ kind: 'stage', id, stage: 'design' })).stage).toBe('design')
    expect((await perform({ kind: 'assign', id, contextId: null })).assignments?.[0]).toMatchObject({
      from: 'work',
      to: null
    })
    expect(await change({ kind: 'assign', id, contextId: 'missing' })).toEqual({ reason: 'missing' })
    expect((await perform({ kind: 'link-session', id, session: 'chat' })).sessions).toEqual(['chat'])
    expect((await perform({ kind: 'link-session', id, session: 'chat' })).sessions).toEqual(['chat'])
  })
  it('bindet Diskussion, Antworten und Freigabe an den Stand und trennt sie vom Merge', async () => {
    const { perform, change, dispose, parts } = setup()
    expect(await change(merge)).toEqual({ reason: 'unapproved' })
    await perform({ kind: 'note', id, head, base, excerpt: 'Zeile', text: 'Falsch' })
    expect(await change(approve)).toEqual({ reason: 'blocked' })
    expect((await perform({ kind: 'reply', id, index: 0, text: 'Behoben' })).notes[0]?.replies?.[0]?.text).toBe(
      'Behoben'
    )
    expect(await change({ kind: 'reply', id, index: 1, text: 'Antwort' })).toEqual({ reason: 'invalid' })
    await perform({ kind: 'resolve', id, index: 0 })
    expect((await perform(approve)).approval).toBe(head + ':' + base)
    expect(await change({ ...merge, head: 'neu' })).toEqual({ reason: 'unapproved' })
    expect((await perform(merge)).merged).toBe(true)
    expect(dispose).toHaveBeenCalledOnce()
    expect(value(await createPullRequests(parts).list(root)).items[0]?.merged).toBe(true)
    expect(await change(merge)).toEqual({ reason: 'blocked' })
  })
  it('verweigert alte, schmutzige, nicht lesbare und extern blockierte Stände', async () => {
    const { change, remote } = setup()
    expect(await change({ ...approve, base: 'neu' })).toEqual({ reason: 'stale' })
    expect(await change({ ...approve, head: 'neu' })).toEqual({ reason: 'stale' })
    remote.inspect = async () => ({ value: { ...info, dirty: true } })
    expect(await change(approve)).toEqual({ reason: 'dirty' })
    remote.inspect = async () => ({ reason: 'offline' })
    expect(await change(approve)).toEqual({ reason: 'offline' })
    expect(await setup({ blockers: ['#9'] }).change(approve)).toEqual({ reason: 'blocked' })
    expect(await setup({ tickets: ['.scratch/x/issues/99-x.md'] }).change(approve)).toEqual({ reason: 'blocked' })
  })
  it('gibt die Reservierung auch bei Abbruch der Veröffentlichung frei', async () => {
    const { git, perform, change, dispose, remote } = setup()
    await perform({ ...merge, kind: 'push' })
    expect(dispose).toHaveBeenCalledOnce()
    remote.run = async () => ({ reason: 'offline' })
    expect(await change({ ...merge, kind: 'publish' })).toEqual({ reason: 'offline' })
    expect(dispose).toHaveBeenCalledTimes(2)
    git.nativeFolders.claimWriter = async () => ({ reason: 'busy' })
    expect(await change({ ...merge, kind: 'push' })).toEqual({ reason: 'busy' })
  })
  it('verbindet und trennt GitHub unter Beibehaltung der lokalen ID und der Favoriten', async () => {
    const { perform, change, remote } = setup()
    const synced = value(await change({ kind: 'sync' }))
    expect(synced.items).toHaveLength(2)
    await perform({ kind: 'favorite', id: 'foreign' })
    const linked = value(await change(pair))
    expect(linked.items).toHaveLength(1)
    expect(linked.items[0]).toMatchObject({ id, github, favorite: true })
    expect(await change(approve)).toEqual({ reason: 'blocked' })
    remote.inspect = async () => ({ value: { ...info, checksPassed: true } })
    expect((await perform(approve)).approval).toBeTruthy()
    const request = {
      op: 'comment',
      body: 'Test',
      reply: null,
      login: 'ann',
      head,
      number: 42,
      repository: github.repository
    } as const
    await perform({ kind: 'remote', id, request })
    expect((await perform({ kind: 'remote', id, request: { op: 'unpair', ...github } })).github).toBeNull()
    remote.interact = async () => ({ reason: 'offline' })
    expect(await change(pair)).toEqual({ reason: 'offline' })
  })
  it('behandelt eine externe Übernahme nur nach ausdrücklicher Bestätigung und erneuter Prüfung', async () => {
    const { remote, perform, change } = setup()
    const action = { kind: 'integrated', id, head, base } as const
    expect(await change({ ...action, head: base })).toEqual({ reason: 'stale' })
    remote.inspect = async () => ({ reason: 'missing' })
    expect(await change(action)).toEqual({ reason: 'missing' })
    remote.inspect = async () => ({ value: { ...info, dirty: true } })
    expect(await change(action)).toEqual({ reason: 'dirty' })
    remote.inspect = async () => ({ value: info })
    expect((await perform(action)).closed).toBe(true)
    expect(await change(action)).toEqual({ reason: 'blocked' })
  })
})
