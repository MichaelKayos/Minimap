import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'

const facts: CheckoutFacts = { kind: 'git', path: '/a', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/.git' }
const fresh: AgentRecipient = { kind: 'agent', session: 'neu', instance: 'claude', agent: 'claude', account: 'konto' }
const user = { kind: 'user' } as const
const uuid = () => crypto.randomUUID()

function storeAt(path: string): WorkContextStore {
  const execute = workContextDatabase(path)
  let now = 1000
  return workContextClient(
    async (request) => execute(structuredClone(request)),
    () => now++
  )
}
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

/** Ein Stand mit lesbarem Ziel und einer an den neuen Chat gebundenen Übergabe. */
async function bound(store: WorkContextStore) {
  const bind = valueOf(await store.bind(facts))
  if (bind.kind !== 'bound') throw new Error('nicht gebunden')
  const { projectId } = bind
  const entries = [{ id: uuid(), section: 'goal', text: 'Vertraulicher Export' }]
  const draft = { operationId: uuid(), title: 'Vertraulich', entries, provenance: { origin: 'user' } as const }
  const context = valueOf(await store.create(projectId, draft))
  valueOf(
    await store.setSectionRight(projectId, context.id, { section: 'goal', role: 'read', confirm: false, export: true })
  )
  const material = valueOf(await store.derivationMaterial(projectId, context.id, 'read', { recipient: user, at: 2000 }))
  const input = { kind: 'summary' as const, text: 'Weiter', basis: material.basis, purpose: 'read' as const }
  const doc = valueOf(await store.recordDerivation(projectId, context.id, input, { recipient: user, at: 2001 }))
  const binding = { session: 'neu', source: 'alt', instance: 'claude', account: 'konto', derivationId: doc.id }
  valueOf(await store.bindContinuation(projectId, context.id, binding))
  return { projectId, id: context.id, revision: context.revision }
}

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Endgültiges Löschen und Fortsetzungen (Tickets 70 und 72)', { timeout: 30_000 }, () => {
  let directory = ''
  let path = ''
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-deletion-continuation-'))
    path = join(directory, 'work-contexts.sqlite')
  })
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true })
  })

  it('hinterlässt dem neuen Chat „Quelle gelöscht“ mit Fassung und Ergebnis der Übergabe, ohne Namen', async () => {
    const store = storeAt(path)
    const { projectId, id, revision } = await bound(store)
    valueOf(await store.reserveContinuation(projectId, { session: 'neu', recipient: fresh, commandId: 'c1' }))
    valueOf(await store.settleContinuation(projectId, 'neu', 'c1', 'sent'))
    const scope = valueOf(await store.deletionScope(projectId, id))
    valueOf(await store.deleteContext(projectId, id, scope))
    expect(valueOf(await store.continuations(projectId))).toEqual([])
    const links = valueOf(await store.sessionLinks(projectId))
    expect(links.deleted).toEqual([{ session: 'neu', contextId: id, kind: 'continuation', revision, outcome: 'sent' }])
    expect(JSON.stringify(links)).not.toContain('Vertraulich')
    await store.close()
  })

  it('nennt bei einer noch nicht gesendeten Übergabe keine Fassung', async () => {
    const store = storeAt(path)
    const { projectId, id } = await bound(store)
    valueOf(await store.deleteContext(projectId, id, valueOf(await store.deletionScope(projectId, id))))
    expect(valueOf(await store.sessionLinks(projectId)).deleted).toEqual([
      { session: 'neu', contextId: id, kind: 'continuation' }
    ])
    await store.close()
  })
})
