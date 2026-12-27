import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'

vi.mock('@src/main/adapters/sqlite/work-context-worker?modulePath', () => ({ default: '' }))

const main: CheckoutFacts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' }
const entry = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'notes', text: 'Ziel' }
const valueOf = <T>(reply: { value: T } | { reason: string }): T => {
  if (!('value' in reply)) throw new Error(reply.reason)
  return reply.value
}
const draftOf = (draftId: string, text: string) => ({
  id: draftId,
  base: 1,
  operationId: crypto.randomUUID(),
  changes: [{ kind: 'edit' as const, id: entry.id, text, base: 1 }]
})

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Ein Entwurf in zwei Fenstern (P1-7, S-62)', { timeout: 30_000 }, () => {
  let store: WorkContextStore
  let projectId: string
  let id: string
  // Die Uhr steht: Auch in derselben Millisekunde überschreibt kein Fenster das andere.
  const clock = { now: 1000 }
  beforeEach(async () => {
    const execute = workContextDatabase(':memory:')
    store = workContextClient(
      async (request) => execute(structuredClone(request)),
      () => clock.now
    )
    const bound = valueOf(await store.bind(main))
    if (bound.kind !== 'bound') throw new Error('nicht gebunden')
    projectId = bound.projectId
    const made = await store.create(projectId, {
      operationId: crypto.randomUUID(),
      title: 'Stand',
      entries: [entry],
      provenance: { origin: 'user' }
    })
    id = valueOf(made).id
  })
  afterEach(() => store.close())

  it('weist ein Sichern über einen inzwischen fremd gesicherten Entwurf ab, statt ihn zu überschreiben', async () => {
    const draftId = crypto.randomUUID()
    const first = valueOf(await store.saveDraft(projectId, id, draftOf(draftId, 'Fenster 1')))
    // Fenster 2 übernimmt den gesicherten Entwurf und sichert ihn weiter.
    const adopted = valueOf(await store.drafts(projectId, id))[0]
    expect(adopted?.saved).toBe(first.saved)
    const second = valueOf(
      await store.saveDraft(projectId, id, { ...draftOf(draftId, 'Fenster 2'), known: first.saved })
    )
    expect(second.saved).toBeGreaterThan(first.saved)
    // Fenster 1 kennt nur seinen eigenen Stand der Zeile: abgewiesen, der Entwurf von Fenster 2 bleibt.
    expect(await store.saveDraft(projectId, id, { ...draftOf(draftId, 'Fenster 1b'), known: first.saved })).toEqual({
      reason: 'stale'
    })
    expect(await store.saveDraft(projectId, id, draftOf(draftId, 'ohne Stand'))).toEqual({ reason: 'stale' })
    const stored = valueOf(await store.drafts(projectId, id))
    expect(stored.map((draft) => draft.changes[0])).toEqual([expect.objectContaining({ text: 'Fenster 2' })])
  })

  it('weist ein Sichern ab, dessen Zeile ein anderes Fenster inzwischen bestätigt oder verworfen hat', async () => {
    const draftId = crypto.randomUUID()
    const first = valueOf(await store.saveDraft(projectId, id, draftOf(draftId, 'Fenster 1')))
    valueOf(await store.discardDraft(projectId, id, draftId))
    expect(await store.saveDraft(projectId, id, { ...draftOf(draftId, 'spät'), known: first.saved })).toEqual({
      reason: 'stale'
    })
    expect(valueOf(await store.drafts(projectId, id))).toEqual([])
  })
})
