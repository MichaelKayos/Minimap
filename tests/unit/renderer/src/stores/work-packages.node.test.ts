import { pullRequests } from '@src/shared/contract/pull-requests'
import { requestClient } from '@src/renderer/src/pull-requests/client'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import { entryPath } from '@src/shared/brands'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useWorkPackagesStore } from '@src/renderer/src/stores/work-packages'
import { packageGroups, selectionState } from '@src/renderer/src/workflow/work-package'

const a = entryPath('.scratch/a/issues/01-test.md')
const b = entryPath('.scratch/b/issues/02-test.md')
const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const path = '/repo.worktrees/package-test'
const title = 'Test'
const branch = 'minimap/package/test'
const base = 'main'
const draft = {
  id: 'draft',
  branch,
  base,
  title,
  description: '',
  worktree: path,
  contextId: id,
  tickets: [a],
  favorite: false,
  blockers: [],
  stage: 'ideation' as const,
  platform: null,
  assignees: [],
  closed: false,
  merged: false,
  local: true,
  approval: null,
  notes: []
}
const snapshot = { items: [{ ...draft, scheduledTickets: [a] }], revision: 2, invalid: 0, login: null, syncedAt: null }
const context = { id, projectId, title, revision: 1, created: 1, updated: 1, entries: [], conflicts: [] }
const link = { kind: 'ticket' as const, ref: a, id, status: 'current' as const, here: true, created: 1 }
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  api.answer(contract.newSession.packageWorktree, () => ({ ok: true, path, branch, base }))
  api.answer(pullRequests.list, () => ({ value: { ...snapshot, items: [] } }))
  api.answer(pullRequests.create, ({ tickets }) => ({ value: { ...draft, tickets } }))
  api.answer(contract.workContexts.list, () => ({ value: [{ ...context, purpose: 'package', state: 'active' }] }))
  api.answer(contract.workContexts.create, () => ({ value: context }))
  api.answer(contract.workContexts.assign, () => ({ value: true }))
  api.answer(contract.workContexts.assignments, () => ({
    value: [
      { contextId: id, checkoutId: projectId, title, path, state: 'active', status: 'present', created: 1, here: false }
    ]
  }))
  api.answer(contract.workContexts.links, () => ({ value: [] }))
  api.answer(contract.workContexts.link, ({ link: input }) => ({ value: { ...link, ...input } }))
})

it('fasst die offenen Tickets eines Epics zusammen und hält die Auswahl bei späteren Zugängen fest', () => {
  const feature = { id: 'a', title, epic: 'e', sunset: false }
  const ticket = { path: a, feature: 'a', title, number: '01', status: 'open' }
  const groups = packageGroups(
    [feature, { ...feature, id: 'b' }],
    [
      ticket,
      { ...ticket, status: 'resolved' },
      { ...ticket, status: 'archived' },
      { ...ticket, feature: 'b', path: b }
    ],
    []
  )
  expect(groups.map((group) => group.tickets.map((item) => item.path))).toEqual([[a, b]])
  expect(
    selectionState(
      groups.flatMap((group) => group.tickets),
      new Set([a])
    )
  ).toEqual({ checked: false, indeterminate: true })
})

it('legt bei überlappender Auswahl einen Worktree und einen Stand mit eindeutigen Ticketverweisen an', async () => {
  expect(await useWorkPackagesStore().save(title, '', [a, a, b])).toBe(true)
  expect(api.newSession.packageWorktree).toHaveBeenCalledWith({ title })
  expect(api.workContexts.create).toHaveBeenCalledTimes(1)
  expect(api.workContexts.assign).toHaveBeenCalledWith({ id, path })
  expect(api.workContexts.link).toHaveBeenCalledTimes(2)
  expect(requestClient(api).create).toHaveBeenCalledExactlyOnceWith({
    title,
    contextId: id,
    description: '',
    branch,
    base,
    reuse: true,
    copyPackageTickets: [a, b],
    tickets: [a, b]
  })
})

it('ergänzt ausschließlich fehlende Tickets ohne weiteren Stand oder Worktree', async () => {
  api.answer(contract.workContexts.links, () => ({ value: [link] }))
  api.answer(pullRequests.list, () => ({ value: snapshot }))
  api.answer(pullRequests.change, () => ({ value: snapshot }))
  expect(await useWorkPackagesStore().save('', id, [a, b])).toBe(true)
  expect(requestClient(api).create).not.toHaveBeenCalled()
  expect(requestClient(api).change).toHaveBeenCalledExactlyOnceWith({
    revision: 2,
    action: { kind: 'edit', id: draft.id, title, description: '', tickets: [a, b], copyPackageTickets: [b] }
  })
  expect(api.workContexts.link).toHaveBeenCalledExactlyOnceWith({ id, link: { kind: 'ticket', ref: b } })
  expect(api.newSession.packageWorktree).not.toHaveBeenCalled()
  expect(api.workContexts.create).not.toHaveBeenCalled()
})

it('verwendet nach fehlgeschlagener Zuordnung die angelegte Kopie weiter', async () => {
  const store = useWorkPackagesStore()
  api.answer(contract.workContexts.assign, () => ({ reason: 'busy' }))
  expect(await store.save(title, '', [a])).toBe(false)
  api.answer(contract.workContexts.assign, () => ({ value: true }))
  expect(await store.save(title, '', [a])).toBe(true)
  expect(api.newSession.packageWorktree).toHaveBeenCalledTimes(1)
  expect(api.workContexts.create).toHaveBeenCalledTimes(1)
})

it('ergänzt einen alten Paketstand auf seiner vorhandenen Arbeitskopie ohne neue Ticketauswahl', async () => {
  useWorktreesStore().worktrees = [{ path, branch, base, owner: { kind: 'none' }, state: null, since: 1 }]
  api.answer(contract.workContexts.links, () => ({ value: [link] }))
  const store = useWorkPackagesStore()
  expect(await store.save('', id, [])).toBe(true)
  expect(requestClient(api).create).toHaveBeenCalledExactlyOnceWith({
    title,
    contextId: id,
    description: '',
    tickets: [a],
    copyPackageTickets: [a],
    branch,
    base,
    reuse: true
  })
  expect(api.newSession.packageWorktree).not.toHaveBeenCalled()
  expect(store.savedPr?.id).toBe('draft')
})
it('hängt nach einem Fehler beim Draft denselben PR an, ohne zweite Anlage oder Freigabe', async () => {
  const store = useWorkPackagesStore()
  api.answer(pullRequests.create, () => ({ reason: 'busy' }))
  expect(await store.save(title, '', [a])).toBe(false)
  expect(store.draftFailed).toBe(true)
  api.answer(contract.workContexts.links, () => ({ value: [link] }))
  api.answer(pullRequests.list, () => ({ value: snapshot }))
  expect(await store.save(title, '', [a])).toBe(true)
  expect(store.savedPr?.scheduledTickets).toEqual([a])
  expect(requestClient(api).create).toHaveBeenCalledTimes(1)
  expect(requestClient(api).change).not.toHaveBeenCalled()
  expect(api.workContexts.link).toHaveBeenCalledTimes(1)
  expect(api.newSession.packageWorktree).toHaveBeenCalledTimes(1)
})
it('bleibt bei fehlender Zuordnung ohne zweite Kopie und lehnt ungültige Verweise ab', async () => {
  const store = useWorkPackagesStore()
  expect(await store.save(title, '', [])).toBe(false)
  expect(await store.save(title, '', ['../fremd'])).toBe(false)
  expect(await store.save('', id, [a])).toBe(false)
  expect(requestClient(api).create).not.toHaveBeenCalled()
  expect(api.newSession.packageWorktree).not.toHaveBeenCalled()
})
