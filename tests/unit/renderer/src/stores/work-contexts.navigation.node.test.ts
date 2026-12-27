import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import type { WorkContextDraftState } from '@src/shared/work-contexts/entries'
import { useWorkContextDeletionStore } from '@src/renderer/src/stores/work-context-deletion'
import { useWorkContextDraftsStore } from '@src/renderer/src/stores/work-context-drafts'
import { useWorkContextLifecycleStore } from '@src/renderer/src/stores/work-context-lifecycle'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'

const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const a = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const b = '8e555951-9dc0-41e8-a0e4-6c3b2b4b6f22'
const entry = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b', section: 'notes', text: 'eins' }
const context = (id: string, title: string) => ({
  id,
  projectId,
  title,
  revision: 1,
  created: 1,
  updated: 1,
  entries: [entry],
  conflicts: []
})
const summary = (id: string, title: string) => {
  const { entries: _entries, conflicts: _conflicts, ...rest } = context(id, title)
  return rest
}
const stored = (id: string, saved: number, text: string): WorkContextDraftState => ({
  id,
  base: 1,
  operationId: id,
  changes: [{ kind: 'edit' as const, id: entry.id, text, base: 1 }],
  saved
})

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('Arbeitsstände beim Navigieren (M15, Ticket 53)', () => {
  it('A, B, A: Die späte Antwort zu B ersetzt den geöffneten Stand A nicht', async () => {
    let answerB: (() => void) | undefined
    api.answer(contract.workContexts.read, ({ id }) =>
      id === b
        ? new Promise((resolve) => (answerB = () => resolve({ value: context(b, 'B') })))
        : { value: context(a, 'A') }
    )
    const store = useWorkContextsStore()
    await store.open(a)
    const late = store.open(b)
    await vi.waitFor(() => expect(answerB).toBeDefined())
    await store.open(a)
    answerB!()
    await late
    expect(store.current?.id).toBe(a)
  })

  it('kennt nur die Stände des Projekts dieses Fensters; vor dem Laden gilt jeder (D50)', async () => {
    api.answer(contract.workContexts.list, () => ({ value: [summary(a, 'A')] }))
    const store = useWorkContextsStore()
    expect(store.exists(b)).toBe(true)
    await store.load()
    expect(store.loaded).toBe(true)
    expect(store.exists(a)).toBe(true)
    expect(store.exists(b)).toBe(false)
  })

  it('Zurück und Vor überspringen archivierte Stände nicht, gelöschte schon (P1-10)', async () => {
    const archivedA = { ...context(a, 'A'), state: 'archived' as const }
    api.answer(contract.workContexts.list, () => ({ value: [summary(b, 'B')] }))
    api.answer(contract.workContexts.read, ({ id }) => ({ value: id === a ? archivedA : context(b, 'B') }))
    const store = useWorkContextsStore()
    await store.load()
    // Hier geöffnet und archiviert: Er steht nicht in der Liste, bleibt aber im Verlauf erreichbar.
    await store.open(a)
    expect(store.contexts.map(({ id }) => id)).toEqual([b])
    expect(store.exists(a)).toBe(true)
    useWorkContextDeletionStore().purge(a)
    expect(store.exists(a)).toBe(false)
  })

  it('ein in einem anderen Fenster archivierter Stand bleibt im Verlauf erreichbar', async () => {
    api.answer(contract.workContexts.list, () => ({ value: [summary(a, 'A'), summary(b, 'B')] }))
    api.answer(contract.workContexts.archive, () => ({ value: [] }))
    const store = useWorkContextsStore()
    useWorkContextLifecycleStore().follow()
    await store.load()
    api.answer(contract.workContexts.list, () => ({ value: [summary(b, 'B')] }))
    api.answer(contract.workContexts.archive, () => ({ value: [{ ...summary(a, 'A'), state: 'archived' as const }] }))
    api.emit('workContexts.lifecycleChanged', { id: a, at: 1 })
    await vi.waitFor(() => expect(store.contexts.map(({ id }) => id)).toEqual([b]))
    await vi.waitFor(() => expect(store.exists(a)).toBe(true))
  })

  it('ein neuer Stand aus einem anderen Fenster kommt in die Liste', async () => {
    api.answer(contract.workContexts.list, () => ({ value: [summary(a, 'A')] }))
    const store = useWorkContextsStore()
    store.follow()
    await store.load()
    api.answer(contract.workContexts.list, () => ({ value: [summary(a, 'A'), summary(b, 'B')] }))
    api.emit('workContexts.changed', { id: b, revision: 1 })
    await vi.waitFor(() => expect(store.contexts.map(({ id }) => id)).toEqual([a, b]))
  })
})

describe('Entwürfe anderer Fenster (M15, Ticket 53, offener Punkt aus 50)', () => {
  const own = '9f666a62-9dc0-41e8-a0e4-6c3b2b4b6f33'
  const other = 'af777b73-9dc0-41e8-a0e4-6c3b2b4b6f44'
  const older = 'b0888c84-9dc0-41e8-a0e4-6c3b2b4b6f55'

  it('alle gesicherten Entwürfe sind erreichbar, nicht nur der neueste', async () => {
    api.answer(contract.workContexts.drafts, () => ({
      value: [stored(older, 1, 'alt'), stored(other, 2, 'fremd'), stored(own, 3, 'eigen')]
    }))
    const drafts = useWorkContextDraftsStore()
    // Ticket 50: Ohne offenen Entwurf übernimmt das Fenster den neuesten.
    expect((await drafts.restore(a))?.id).toBe(own)
    expect(drafts.storedDrafts[a]?.map(({ id }) => id)).toEqual([older, other, own])
  })

  it('übernimmt einen anderen Entwurf; der eigene wird zuerst gesichert und bleibt erreichbar', async () => {
    const saved: string[] = []
    let list = [stored(other, 2, 'fremd')]
    api.answer(contract.workContexts.drafts, () => ({ value: list }))
    api.answer(contract.workContexts.saveDraft, ({ draft }) => {
      saved.push(draft.id)
      list = [...list, { ...draft, saved: 4 }]
      return { value: { ...draft, saved: 4 } }
    })
    const drafts = useWorkContextDraftsStore()
    drafts.change(a, 1, { kind: 'edit', id: entry.id, text: 'mein' })
    const mine = drafts.drafts[a]!.id
    await drafts.loadStored(a)
    expect(await drafts.adopt(a, other)).toBe(true)
    expect(saved).toEqual([mine])
    expect(drafts.drafts[a]).toMatchObject({ id: other, changes: [{ text: 'fremd' }] })
    expect(drafts.unsaved).toEqual([])
    expect(drafts.storedDrafts[a]?.map(({ id }) => id)).toEqual([other, mine])
    expect(await drafts.adopt(a, '00000000-0000-4000-8000-000000000000')).toBe(false)
  })

  it('scheitert das Sichern des eigenen, bleibt er offen und nichts wird übernommen', async () => {
    api.answer(contract.workContexts.drafts, () => ({ value: [stored(other, 2, 'fremd')] }))
    api.answer(contract.workContexts.saveDraft, () => ({ reason: 'storage' }))
    const drafts = useWorkContextDraftsStore()
    drafts.change(a, 1, { kind: 'edit', id: entry.id, text: 'mein' })
    await drafts.loadStored(a)
    expect(await drafts.adopt(a, other)).toBe(false)
    expect(drafts.drafts[a]).toMatchObject({ changes: [{ text: 'mein' }] })
  })
})
