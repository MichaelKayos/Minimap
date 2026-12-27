import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { contract } from '@src/shared/contract'
import type { WorkContextSummary } from '@src/shared/work-contexts/model'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWorkContextDeletionStore } from '@src/renderer/src/stores/work-context-deletion'
import { useWorkContextDraftsStore } from '@src/renderer/src/stores/work-context-drafts'
import { useWorkContextExchangeStore } from '@src/renderer/src/stores/work-context-exchange'
import { useWorkContextExchangeReconcileStore } from '@src/renderer/src/stores/work-context-exchange-reconcile'
import { useWorkContextLifecycleStore } from '@src/renderer/src/stores/work-context-lifecycle'
import { useWorkContextSessionsStore } from '@src/renderer/src/stores/work-context-sessions'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'

const gone = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const kept = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12'
const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const summary = (id: string, title: string): WorkContextSummary => ({
  id,
  projectId,
  title,
  revision: 1,
  created: 1,
  updated: 1
})

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

describe('Endgültiges Löschen im Fenster (Ticket 72)', () => {
  it('räumt nach dem Löschen in einem anderen Fenster Liste, Archiv und Editor, ohne Namen zu nennen', async () => {
    const contexts = useWorkContextsStore()
    const lifecycle = useWorkContextLifecycleStore()
    contexts.contexts = [summary(gone, 'Geheim'), summary(kept, 'Bleibt')]
    contexts.current = { ...summary(gone, 'Geheim'), entries: [], conflicts: [] }
    lifecycle.archived = [summary(gone, 'Geheim')]
    const drafts = useWorkContextDraftsStore()
    drafts.change(gone, 1, { kind: 'edit', id: crypto.randomUUID(), text: 'Ungesichert' })
    expect(drafts.unsaved).toEqual([gone])
    const sessions = useWorkContextSessionsStore()
    sessions.previews.set(gone, {
      id: gone,
      title: 'Geheim',
      revision: 1,
      digest: '0123456789abcdef',
      text: 'Geheim',
      grants: []
    })
    useWorkContextDeletionStore().follow()
    api.emit('workContextDeletion.deleted', { id: gone, at: 1 })
    expect(contexts.contexts.map((item) => item.id)).toEqual([kept])
    expect(contexts.current).toBeNull()
    expect(lifecycle.archived).toEqual([])
    expect(drafts.unsaved).toEqual([])
    expect(drafts.drafts).toEqual({})
    expect(sessions.previews.has(gone)).toBe(false)
    expect(api.workContexts.saveDraft).not.toHaveBeenCalled()
    // Der ungesicherte Entwurf geht mit, aber nie still (S-62): ein Wort, ohne Namen.
    const notices = useNoticesStore().items
    expect(notices.map((item) => item.text)).toEqual(['Ungesicherter Entwurf verloren · Arbeitsstand gelöscht'])
    expect(JSON.stringify(notices)).not.toContain('Geheim')
  })

  it('meldet im bestätigenden Fenster nur die Löschung, auch mit offenem Entwurf', async () => {
    useWorkContextsStore().contexts = [summary(gone, 'Geheim')]
    useWorkContextDraftsStore().change(gone, 1, { kind: 'edit', id: crypto.randomUUID(), text: 'Ungesichert' })
    const deletion = useWorkContextDeletionStore()
    deletion.follow()
    const scope = { revision: 1, revisions: 1, milestones: 0, suggestions: 0, conflicts: 0, drafts: 1 }
    const counted = { ...scope, links: 0, grants: 0, sessions: 0, derivations: 0, dependents: 0 }
    api.answer(contract.workContextDeletion.scope, () => ({ value: { ...counted, files: [] } }))
    // Das Ereignis der Löschung trifft vor der Antwort ein.
    vi.mocked(api.workContextDeletion.remove).mockImplementation(async () => {
      api.emit('workContextDeletion.deleted', { id: gone, at: 1 })
      return { value: true }
    })
    const shown = vi.spyOn(useNoticesStore(), 'show')
    await deletion.ask(gone)
    expect(await deletion.confirm('Geheim')).toBe(true)
    expect(shown.mock.calls.map(([notice]) => notice.text)).toEqual(['„Geheim“ wurde endgültig gelöscht.'])
  })

  it('meldet nichts, wenn kein offener Entwurf zum gelöschten Stand gehört', () => {
    useWorkContextsStore().contexts = [summary(gone, 'Geheim')]
    useWorkContextDeletionStore().follow()
    api.emit('workContextDeletion.deleted', { id: gone, at: 1 })
    expect(useNoticesStore().items).toEqual([])
  })

  it('leert nach dem Löschen Export- und Abgleich-Vorschau samt Entscheidungen (72.2)', () => {
    const checkout = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f13'
    const exchange = useWorkContextExchangeStore()
    const reconcile = useWorkContextExchangeReconcileStore()
    exchange.open(gone, checkout)
    reconcile.open(gone, checkout)
    exchange.preview = { geheim: 'Geheim' } as unknown as typeof exchange.preview
    exchange.outcome = { kind: 'written' } as unknown as typeof exchange.outcome
    reconcile.preview = { geheim: 'Geheim' } as unknown as typeof reconcile.preview
    reconcile.combine('import', 'k', 'Geheim kombiniert')
    useWorkContextDeletionStore().follow()
    api.emit('workContextDeletion.deleted', { id: gone, at: 1 })
    expect(exchange.id).toBeUndefined()
    expect(exchange.preview).toBeNull()
    expect(exchange.outcome).toBeNull()
    expect(reconcile.id).toBeUndefined()
    expect(reconcile.preview).toBeNull()
    expect(JSON.stringify(reconcile.decisions)).not.toContain('Geheim')
  })

  it('lässt die Vorschau eines anderen Stands beim Löschen stehen', () => {
    const exchange = useWorkContextExchangeStore()
    exchange.open(kept, '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f13')
    exchange.preview = { bleibt: true } as unknown as typeof exchange.preview
    useWorkContextDeletionStore().follow()
    api.emit('workContextDeletion.deleted', { id: gone, at: 1 })
    expect(exchange.preview).not.toBeNull()
  })

  it('zeigt bei der Session eines gelöschten Schreibziels „Quelle gelöscht“ und verlangt „Ohne Kontext“', async () => {
    api.answer(contract.workContexts.sessions, () => ({
      value: {
        links: [],
        uses: [],
        deleted: [{ session: 's1', contextId: gone, kind: 'target', revision: 2, outcome: 'sent' }]
      }
    }))
    const sessions = useWorkContextSessionsStore()
    await sessions.load()
    expect(sessions.composer('s1')).toEqual({ kind: 'removed' })
    expect(sessions.composer('s2')).toEqual({ kind: 'none' })
    expect(sessions.attachedFor('s1')).toBeUndefined()
    expect(sessions.blocks('s1')).toBe(true)
    api.answer(contract.workContexts.detachSession, () => ({ value: true }))
    await sessions.detach('s1')
    expect(api.workContexts.detachSession).toHaveBeenCalledWith({ session: 's1' })
  })
})
