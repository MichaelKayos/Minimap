import { describe, expect, it } from 'vitest'
import type { WorkContextStore } from '@src/main/ports/work-context-store'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { baseContext, baseDigest } from '@src/shared/work-contexts/base-context'
import { selected, sourceDigest } from '@src/shared/work-contexts/sources'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'

const facts = { kind: 'git', path: '/a', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/.git' } as const
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' }
const link = { session: 's1', instance: 'claude', account: 'konto', origin: false }
const uuid = () => crypto.randomUUID()

const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

/** Ein Projekt mit einem Stand, dessen Anforderungen Agenten bearbeiten dürfen. */
async function setup() {
  let now = 1000
  const store = memoryWorkContextStore(() => now++)
  const bound = valueOf(await store.bind(facts))
  if (bound.kind !== 'bound') throw new Error('nicht gebunden')
  const { projectId } = bound
  const entries = [{ id: uuid(), section: 'requirements', text: 'Anforderung' }]
  const draft = { operationId: uuid(), title: 'B', entries, provenance: { origin: 'user' } as const }
  const context = valueOf(await store.create(projectId, draft))
  valueOf(
    await store.setSectionRight(projectId, context.id, {
      section: 'requirements',
      role: 'edit',
      confirm: false,
      export: false
    })
  )
  return { store, projectId, id: context.id }
}

/** Bestätigt die Anforderungen als Quelle: Danach besteht eine gültige, schreibgeschützte Freigabe. */
async function confirmSource(store: WorkContextStore, projectId: string, id: string) {
  valueOf(await store.linkSource(projectId, 's1', id))
  const preview = valueOf(await store.sourcePreview(projectId, 's1', id))
  const sections = ['requirements']
  const digest = sourceDigest(preview.revision, selected(preview.sections, sections))
  valueOf(await store.prepareSource(projectId, id, agent, { revision: preview.revision, sections, digest }))
}

/** Der Grundkontext, wie „Mit Kontext senden“ ihn bestätigt (Ticket 58). */
async function attached(store: WorkContextStore, projectId: string, id: string) {
  const [context, structure, access] = await Promise.all([
    store.read(projectId, id),
    store.structure(projectId, id),
    store.access(projectId, id)
  ])
  const { revision, entries } = valueOf(context)
  return { revision, digest: baseDigest(baseContext(entries, valueOf(structure), valueOf(access).sections)) }
}

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Wissensquellen und Schreibziel derselben Session (Tickets 58 und 63, D12)', { timeout: 30_000 }, () => {
  it('verweigert das Schreibziel als Quelle schon nach dem Anhängen, vor jedem Versand', async () => {
    const { store, projectId, id } = await setup()
    valueOf(await store.attachSession(projectId, id, link))
    expect(await store.linkSource(projectId, 's1', id)).toEqual({ reason: 'invalid' })
    const view = valueOf(await store.sources(projectId, 's1'))
    expect(view.candidates.map((candidate) => candidate.id)).not.toContain(id)
  })

  it('beendet beim Anhängen als Ziel die Rolle als Quelle, sodass der Agent schreiben darf', async () => {
    const { store, projectId, id } = await setup()
    await confirmSource(store, projectId, id)
    const base = await attached(store, projectId, id)
    valueOf(await store.attachSession(projectId, id, { ...link, attached: base }))
    expect(valueOf(await store.sources(projectId, 's1')).sources).toEqual([])
    const reserved = valueOf(
      await store.reserveContext(projectId, id, { session: 's1', recipient: agent, ...base, commandId: 'c1' })
    )
    expect(reserved.kind).toBe('ready')
    const change = {
      operationId: uuid(),
      base: base.revision,
      changes: [{ kind: 'add' as const, entry: { id: uuid(), section: 'requirements', text: 'vom Agenten' } }],
      provenance: { origin: 'agent' as const }
    }
    const written = await store.update(projectId, id, change, { recipient: agent, at: Date.now() + 1_000_000 })
    expect(written).not.toMatchObject({ cause: 'source-read-only' })
    expect(written).toMatchObject({ value: { revision: base.revision + 1 } })
  })

  it('lässt einen Widerruf der Quelle beim Anhängen stehen (D54)', async () => {
    const { store, projectId, id } = await setup()
    await confirmSource(store, projectId, id)
    valueOf(await store.revokeSource(projectId, 's1', id))
    valueOf(await store.attachSession(projectId, id, link))
    const grants = valueOf(await store.access(projectId, id)).grants
    expect(grants).toMatchObject([{ use: 'source', revoked: expect.any(Number) }])
  })
})
