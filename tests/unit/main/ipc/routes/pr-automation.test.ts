import { createGitHubClient } from '@src/main/adapters/github-cli'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { describe, it, expect, vi } from 'vitest'
import { mkdtemp, rm, writeFile, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { automaticLimit } from '@src/main/autopilot'
import { incrementReader } from '@src/main/pull-requests/automatic'
import { loadState, saveState } from '@src/main/pull-requests/state'
import { prAutomation } from '@src/main/ipc/routes/pr-automation'
import { absolutePath, entryPath } from '@src/shared/brands'
import { prDefaults } from '@src/shared/autopilot/pr-options'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { createWorkContexts } from '@src/main/work-contexts'
import { createPullRequestGit } from '@src/main/adapters/git-cli/pr-git'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeGit } from '@tests/fakes/git'

const remote = vi.hoisted(() => ({ list: vi.fn(), change: vi.fn() }))
vi.mock('@src/main/pull-requests', async (original) => ({
  ...(await original<typeof import('@src/main/pull-requests')>()),
  createPullRequests: () => remote
}))
const id = 'pr-1'
const branch = 'feature/csv'
const head = 'a'.repeat(40)
const file = entryPath('ticket.md')
const checkout = { changes: 0, conflicts: 0, ahead: null, behind: null, operation: null }

async function setup(clean: (cleanup: () => Promise<void>) => void) {
  const folder = await mkdtemp(join(tmpdir(), 'pr-automation-'))
  clean(() => rm(folder, { recursive: true, force: true }))
  const root = absolutePath(await realpath(folder))
  const git = fakeGit()
  git.nativeFolders.list = async () => ({ value: [{ key: root, path: root, busy: false }] })
  git.workflow.currentBranch = async () => ({ value: branch + '\n' })
  git.workflow.head = async () => ({ value: head + '\n' })
  git.checkout.status = async () => ({ value: checkout })
  const workContexts = createWorkContexts(memoryWorkContextStore(), nodeGitFiles)
  const context = await workContexts
    .as({ kind: 'user' })
    .create(root, { operationId: crypto.randomUUID(), title: 'CSV', entries: [], provenance: { origin: 'user' } })
  if (!('value' in context)) throw Error(context.reason)
  const contextId = context.value.id
  const { appData } = memoryAppData()
  const pullRequestGit = createPullRequestGit(
    { runGit: async () => ({ reason: 'failed' }) },
    createGitHubClient(async () => undefined)
  )
  const parts = {
    git,
    prProfile: jsonPullRequests(appData),
    workflows: jsonWorkflows(appData),
    workContexts,
    files: environmentFiles,
    ports: { pullRequestGit }
  }
  const service = prAutomation(parts)
  const pr = {
    id,
    branch,
    worktree: root,
    contextId,
    tickets: [file],
    local: true,
    closed: false,
    merged: false,
    blockers: []
  }
  const snapshot = (changes: object = {}) => ({ value: { items: [{ ...pr, ...changes }], revision: 4 } })
  remote.list.mockReset().mockResolvedValue(snapshot())
  remote.change.mockReset().mockResolvedValue(snapshot({ sessions: ['session'] }))
  const ticket = { path: file, hash: 'v1' }
  const batch = { binding: { id, contextId, branch, head }, optionsRevision: 0, tickets: [ticket] }
  const save = { scope: 'pr' as const, id, contextId, revision: 0, options: { ...prDefaults, mode: 'manual' as const } }
  return { service, parts, root, git, snapshot, batch, save, workContexts }
}

describe('Auftragsbindung im Hauptprozess', () => {
  it('reserviert die Pakettickets und übergibt nur freigegebene, inhaltsgleiche Dateien', async ({
    onTestFinished
  }) => {
    const { parts, root, snapshot, batch } = await setup(onTestFinished)
    const read = incrementReader(parts, remote, automaticLimit)
    const project = await parts.workContexts.projectId(root)
    if ('reason' in project) throw Error(project.reason)
    expect((await read(root, []))?.managed.size).toBe(0)
    const state = loadState(parts.prProfile, project.value)!
    state.selections[id] = { branch, contextId: batch.binding.contextId, paths: [file], managed: [file, 'neu.md'] }
    expect(saveState(parts.prProfile, project.value, state)).toBe(true)
    await writeFile(join(root, file), 'Inhalt')
    const tickets = [{ path: file, hash: environmentFiles.hash.sha256OfText('Inhalt') }]
    const selected = { scheduledTickets: [file], tickets: [file, 'neu.md'] }
    remote.list.mockResolvedValue(snapshot(selected))
    remote.list.mockResolvedValueOnce({ value: { items: [], invalid: 1 } })
    const missing = await read(root, tickets)
    expect(missing?.managed).toEqual(new Set(selected.tickets))
    expect(missing?.ready.size).toBe(0)
    const plan = await read(root, tickets)
    expect(plan?.limits?.get(id)).toBe(4)
    expect(plan?.managed).toEqual(new Set(selected.tickets))
    expect(plan?.ready.get(file)?.binding).toEqual(batch.binding)
    expect((await read(root, batch.tickets))?.ready.size).toBe(0)
    for (const change of [{ blockers: ['#2'] }, { scheduledTickets: [] }, { scheduledTickets: undefined }]) {
      remote.list.mockResolvedValueOnce(snapshot({ ...selected, ...change }))
      expect((await read(root, tickets))?.ready.size).toBe(0)
    }
    remote.list.mockResolvedValueOnce({ reason: 'busy' })
    expect(await read(root, tickets)).toBeUndefined()
  })
  it('prüft vor der Übergabe die konkrete Datei, hält die ursprüngliche Zuordnung fest und meldet veraltete Ziele', async ({
    onTestFinished
  }) => {
    const { service, root, snapshot, batch } = await setup(onTestFinished)
    const scope = await service.target(root, id)
    if ('reason' in scope) throw Error(scope.reason)
    expect(scope.binding).toEqual(batch.binding)
    expect(scope.paths).toEqual([file])
    await writeFile(join(root, file), 'Inhalt')
    expect(await scope.verify(file, environmentFiles.hash.sha256OfText('Inhalt'))).toBe(true)
    expect(await scope.verify('../privat', 'hash')).toBe(false)
    expect(await scope.verify(file, 'veraltet')).toBe(false)
    expect(await scope.link('session')).toBe(true)
    expect(remote.change).toHaveBeenCalledWith(root, 4, { kind: 'link-session', id, session: 'session' })
    remote.list
      .mockResolvedValueOnce(snapshot({ branch: 'neu' }))
      .mockResolvedValueOnce(snapshot({ contextId: 'fremd' }))
      .mockResolvedValueOnce({ reason: 'busy' })
    for (let i = 0; i < 3; i++) expect(await scope.link('session')).toBe(false)
    remote.change.mockResolvedValueOnce({ reason: 'stale' }).mockResolvedValueOnce(snapshot())
    expect(await scope.link('session')).toBe(false)
    expect(await scope.link('session')).toBe(false)
  })
  it('prüft Optionen und Budget noch einmal mit dem aktuellen Stand der Richtlinie', async ({ onTestFinished }) => {
    const { service, root, batch, save } = await setup(onTestFinished)
    expect(await service.options(root, id)).toMatchObject({ value: { revision: 0, pr: null } })
    expect(await service.options(root, 'fremd')).toEqual({ reason: 'unavailable' })
    expect(await service.options(root, id, { ...save, id: 'fremd' })).toEqual({ reason: 'stale' })
    expect(await service.options(root, id, { ...save, contextId: null })).toEqual({ reason: 'stale' })
    expect(await service.target(root, id, batch)).toEqual({ reason: 'blocked' })
    expect(await service.options(root, id, save)).toMatchObject({ value: { revision: 1, pr: save.options } })
    expect(await service.target(root, id, batch)).toEqual({ reason: 'stale' })
    const changed = { ...batch, optionsRevision: 1 }
    expect(await service.target(root, id, { ...changed, tickets: [...batch.tickets, ...batch.tickets] })).toEqual({
      reason: 'capacity'
    })
    expect(await service.target(root, id, { ...changed, startMinutes: 16 })).toEqual({ reason: 'capacity' })
    expect(await service.target(root, id, changed)).toMatchObject({ binding: batch.binding })
    const automatic = { ...save.options, mode: 'automatic' as const, parallel: 2 }
    await service.options(root, id, { ...save, revision: 1, options: automatic })
    expect(await service.target(root, id, { ...batch, optionsRevision: 2 })).toMatchObject({ binding: batch.binding })
  })
  it('verweigert fehlende und inaktive Ziele sowie fremde oder blockierte PRs', async ({ onTestFinished }) => {
    const { service, root, snapshot, workContexts, batch } = await setup(onTestFinished)
    remote.list.mockResolvedValueOnce({ reason: 'busy' }).mockResolvedValueOnce({ reason: 'busy' })
    expect(await service.target(root, id)).toEqual({ reason: 'unavailable' })
    expect(await service.options(root, id)).toEqual({ reason: 'unavailable' })
    for (const change of [{ closed: true }, { merged: true }, { blockers: ['#2'] }, { local: false }]) {
      remote.list.mockResolvedValueOnce(snapshot(change))
      expect(await service.target(root, id)).toEqual({ reason: 'blocked' })
    }
    for (const change of [{ contextId: null }, { worktree: null }, { branch: null }, { worktree: '/fremd' }]) {
      remote.list.mockResolvedValueOnce(snapshot(change))
      expect(await service.target(root, id)).toEqual({ reason: 'wrongBranch' })
    }
    remote.list.mockResolvedValueOnce(snapshot({ contextId: 'gelöscht' }))
    expect(await service.target(root, id)).toEqual({ reason: 'inactive' })
    remote.list.mockResolvedValueOnce({ reason: 'invalid' })
    expect(await service.target(root, id)).toEqual({ reason: 'unavailable' })
    vi.spyOn(workContexts, 'projectId').mockResolvedValue({ reason: 'unavailable' })
    expect(await service.options(root, id)).toEqual({ reason: 'unavailable' })
    expect(await service.target(root, id, batch)).toEqual({ reason: 'unavailable' })
  })
  it('verweigert Konflikte, unbekannte Git-Zustände, falsche Branches und ungültige Spitzen', async ({
    onTestFinished
  }) => {
    const { service, root, git } = await setup(onTestFinished)
    const read = () => service.target(root, id)
    vi.spyOn(git.nativeFolders, 'list').mockResolvedValueOnce({ reason: 'unavailable' })
    expect(await read()).toEqual({ reason: 'unavailable' })
    vi.spyOn(git.checkout, 'status')
      .mockResolvedValueOnce({ reason: 'unreadable' })
      .mockResolvedValueOnce({ value: { ...checkout, operation: 'merge' } })
      .mockResolvedValueOnce({ value: { ...checkout, conflicts: 1 } })
    expect(await read()).toEqual({ reason: 'unavailable' })
    expect(await read()).toEqual({ reason: 'busy' })
    expect(await read()).toEqual({ reason: 'busy' })
    vi.spyOn(git.workflow, 'currentBranch')
      .mockResolvedValueOnce({ reason: 'missing' })
      .mockResolvedValueOnce({ value: 'main' })
    expect(await read()).toEqual({ reason: 'unavailable' })
    expect(await read()).toEqual({ reason: 'wrongBranch' })
    vi.spyOn(git.workflow, 'head')
      .mockResolvedValueOnce({ reason: 'no-commit' })
      .mockResolvedValueOnce({ value: 'abcd' })
    expect(await read()).toEqual({ reason: 'unavailable' })
    expect(await read()).toEqual({ reason: 'wrongBranch' })
  })
})
