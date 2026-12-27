import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { SCHEMA_STEPS } from '@src/main/adapters/sqlite/work-context-schema'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { legacyStore } from './legacy-store'

const facts: CheckoutFacts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' }
const entry = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'notes', text: 'Ziel' }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }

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
async function seeded(store: WorkContextStore, title = 'Stand') {
  const bound = valueOf(await store.bind(facts))
  if (bound.kind !== 'bound') throw new Error('nicht gebunden')
  const made = valueOf(
    await store.create(bound.projectId, {
      operationId: crypto.randomUUID(),
      title,
      entries: [entry],
      provenance: { origin: 'user' }
    })
  )
  return { projectId: bound.projectId, id: made.id, checkoutId: bound.checkoutId }
}
const edit = (base: number, text: string, origin: 'user' | 'agent' | 'system' = 'user') => ({
  operationId: crypto.randomUUID(),
  base,
  changes: [{ kind: 'edit' as const, id: entry.id, text }],
  provenance: { origin }
})

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Lebenszyklus und Verknüpfungen im Bestand (Ticket 57)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-work-context-lifecycle-'))
    path = join(directory, 'db.sqlite')
  })
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true })
  })

  it('beginnt aktiv mit dynamischer Vorbelegung und behält den Zustand über einen Neustart', async () => {
    const store = storeAt(path)
    const { projectId, id } = await seeded(store)
    expect(valueOf(await store.read(projectId, id))).toMatchObject({
      state: 'active',
      links: 0,
      sourceDefault: 'dynamic'
    })
    expect(valueOf(await store.setState(projectId, id, 'pause'))).toMatchObject({
      state: 'paused',
      revision: 1,
      sourceDefault: 'fixed'
    })
    await store.close()
    const again = storeAt(path)
    expect(valueOf(await again.list(projectId))).toMatchObject([{ id, state: 'paused', sourceDefault: 'fixed' }])
    expect(await again.setState(projectId, id, 'pause')).toEqual({ reason: 'invalid' })
    await again.close()
  })

  it('lässt in der Pause den Nutzer schreiben, sperrt Agenten und Automatik und lässt Freigaben bestehen', async () => {
    const store = storeAt(path)
    const { projectId, id } = await seeded(store)
    await store.setSectionRight(projectId, id, { section: 'notes', role: 'edit', confirm: false, export: false })
    const grant = valueOf(await store.grant(projectId, id, { scope: 'session', use: 'target', recipient: agent }))
    valueOf(await store.setState(projectId, id, 'pause'))
    const as = () => ({ recipient: agent, at: 5000 })
    expect(await store.update(projectId, id, edit(1, 'Agent'), as())).toEqual({ reason: 'denied', cause: 'paused' })
    expect(await store.update(projectId, id, edit(1, 'Automatik', 'system'))).toEqual({
      reason: 'denied',
      cause: 'paused'
    })
    expect(
      valueOf(await store.update(projectId, id, edit(1, 'Nutzer'), { recipient: { kind: 'user' }, at: 5000 }))
    ).toMatchObject({ revision: 2, state: 'paused' })
    // Lesen bleibt für den Agenten erlaubt, die Freigabe unverändert: Keine Session endet.
    expect(valueOf(await store.read(projectId, id, as()))).toMatchObject({ entries: [{ text: 'Nutzer' }] })
    expect(valueOf(await store.access(projectId, id)).grants).toEqual([grant])
    valueOf(await store.setState(projectId, id, 'resume'))
    expect(valueOf(await store.update(projectId, id, edit(2, 'Agent'), as()))).toMatchObject({ revision: 3 })
    await store.close()
  })

  it('ändert Abgeschlossenes erst nach Wiederaufnahme, auch keine Entwürfe und Struktur', async () => {
    const store = storeAt(path)
    const { projectId, id } = await seeded(store)
    valueOf(await store.setState(projectId, id, 'complete'))
    const closed = { reason: 'denied', cause: 'closed' }
    expect(await store.update(projectId, id, edit(1, 'später'))).toEqual(closed)
    const draft = { id: crypto.randomUUID(), base: 1, operationId: crypto.randomUUID(), changes: [] }
    expect(await store.saveDraft(projectId, id, draft)).toEqual(closed)
    expect(await store.addSection(projectId, id, 'Eigener')).toEqual(closed)
    expect(await store.setState(projectId, id, 'pause')).toEqual({ reason: 'invalid' })
    valueOf(await store.setState(projectId, id, 'resume'))
    expect(valueOf(await store.update(projectId, id, edit(1, 'später')))).toMatchObject({
      revision: 2,
      state: 'active'
    })
    await store.close()
  })

  it('zeigt das Archiv nur getrennt und stellt den vorherigen Zustand nach einem Neustart wieder her', async () => {
    const store = storeAt(path)
    const { projectId, id } = await seeded(store, 'Archivstand')
    const other = valueOf(
      await store.create(projectId, {
        operationId: crypto.randomUUID(),
        title: 'Offen',
        entries: [],
        provenance: { origin: 'user' }
      })
    )
    valueOf(await store.setState(projectId, id, 'pause'))
    expect(valueOf(await store.setState(projectId, id, 'archive'))).toMatchObject({
      state: 'archived',
      previous: 'paused'
    })
    expect(valueOf(await store.list(projectId)).map((item) => item.id)).toEqual([other.id])
    expect(valueOf(await store.list(projectId, undefined, true)).map((item) => item.id)).toEqual([id])
    expect(await store.update(projectId, id, edit(1, 'x'))).toEqual({ reason: 'denied', cause: 'closed' })
    await store.close()
    const again = storeAt(path)
    expect(valueOf(await again.setState(projectId, id, 'restore'))).toMatchObject({ state: 'paused' })
    expect(valueOf(await again.list(projectId)).map((item) => item.state)).toEqual(['paused', 'active'])
    expect(valueOf(await again.list(projectId, undefined, true))).toEqual([])
    await again.close()
  })

  it('verknüpft frei mehrere Features, Tickets und Branches; ohne Verknüpfung bleibt der Stand nutzbar', async () => {
    const store = storeAt(path)
    const { projectId, id, checkoutId } = await seeded(store)
    expect(valueOf(await store.links(projectId, id))).toEqual([])
    const refs = [
      { kind: 'feature' as const, ref: '.scratch/native-agent-sessions', version: 'folder' },
      { kind: 'ticket' as const, ref: '.scratch/native-agent-sessions/issues/57.md', version: 'h1' },
      { kind: 'ticket' as const, ref: '.scratch/native-agent-sessions/issues/75.md', version: 'h2' },
      { kind: 'branch' as const, ref: 'feature/m15-57' },
      { kind: 'branch' as const, ref: 'main' }
    ]
    for (const link of refs) valueOf(await store.link(projectId, id, { ...link, checkout: checkoutId }))
    const again = valueOf(await store.link(projectId, id, refs[3]!))
    expect(await store.link(projectId, id, { kind: 'file', ref: '../geheim' })).toEqual({ reason: 'invalid' })
    await store.close()
    const restarted = storeAt(path)
    const stored = valueOf(await restarted.links(projectId, id))
    expect(stored.map((item) => item.ref)).toEqual(refs.map((item) => item.ref))
    expect(stored[3]).toEqual(again)
    expect(valueOf(await restarted.read(projectId, id)).links).toBe(5)
    const seen = valueOf(
      await restarted.confirmLink(projectId, id, stored[1]!.id, { checkout: checkoutId, version: 'h3' })
    )
    expect(seen).toMatchObject({ version: 'h3', checkout: checkoutId })
    expect(await restarted.unlink(projectId, id, stored[0]!.id)).toEqual({ value: true })
    expect(valueOf(await restarted.links(projectId, id))).toHaveLength(4)
    await restarted.close()
  })

  it('hebt einen Bestand der Fassung 4 an: Stände aktiv, ohne Verknüpfungen, Arbeitskopie bleibt bekannt', async () => {
    const { projectId, id } = legacyStore(path, SCHEMA_STEPS.slice(0, 4), facts, [entry])
    const store = storeAt(path)
    expect(valueOf(await store.read(projectId, id))).toMatchObject({ state: 'active', links: 0, entries: [entry] })
    expect(valueOf(await store.bind(facts))).toMatchObject({ kind: 'bound', projectId })
    await store.close()
  })
})
