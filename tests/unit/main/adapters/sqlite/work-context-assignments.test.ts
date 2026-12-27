import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { SCHEMA_STEPS } from '@src/main/adapters/sqlite/work-context-schema'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'
import { legacyStore } from './legacy-store'

type Known = Exclude<CheckoutFacts, { kind: 'unreadable' }>
const main: Known = { kind: 'git', path: '/a/main', folder: 'f-main', anchor: 'g-a', anchorPath: '/a/main/.git' }
const tree: Known = { ...main, path: '/a/wt', folder: 'f-wt' }
const entry = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'notes', text: 'Ziel' }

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
async function bound(store: WorkContextStore, facts: CheckoutFacts) {
  const reply = valueOf(await store.bind(facts))
  if (reply.kind !== 'bound') throw new Error('nicht gebunden')
  return reply
}
async function created(store: WorkContextStore, projectId: string, title: string) {
  const draft = { operationId: crypto.randomUUID(), title, entries: [entry], provenance: { origin: 'user' } as const }
  return valueOf(await store.create(projectId, draft))
}
const at = (facts: Known, checkoutId: string) => ({ checkoutId, path: facts.path, folder: facts.folder })

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Zuordnung von Arbeitsständen und Arbeitskopien im Bestand (Ticket 75)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-work-context-assignments-'))
    path = join(directory, 'work-contexts.sqlite')
  })
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true })
  })

  it('führt mehrere Stände je Arbeitskopie und mehrere Arbeitskopien je Stand in einem Index', async () => {
    const store = storeAt(path)
    const here = await bound(store, main)
    const other = await bound(store, tree)
    expect(other.projectId).toBe(here.projectId)
    const a = await created(store, here.projectId, 'A')
    const b = await created(store, here.projectId, 'B')
    await created(store, here.projectId, 'Ohne Worktree')
    valueOf(await store.assign(here.projectId, a.id, at(main, here.checkoutId)))
    valueOf(await store.assign(here.projectId, a.id, at(tree, other.checkoutId)))
    valueOf(await store.assign(here.projectId, b.id, at(tree, other.checkoutId)))
    // Ein zweites Mal bleibt es bei der einen Zuordnung.
    valueOf(await store.assign(here.projectId, b.id, at(tree, other.checkoutId)))
    const pairs = valueOf(await store.assignments(here.projectId))
    expect(pairs.map((pair) => [pair.title, pair.path, pair.state])).toEqual([
      ['A', '/a/main', 'active'],
      ['A', '/a/wt', 'active'],
      ['B', '/a/wt', 'active']
    ])
    await store.close()
  })

  it('ändert weder Revision noch Zustand noch Rechte des Stands', async () => {
    const store = storeAt(path)
    const here = await bound(store, main)
    const a = await created(store, here.projectId, 'A')
    const before = { read: await store.read(here.projectId, a.id), access: await store.access(here.projectId, a.id) }
    valueOf(await store.assign(here.projectId, a.id, at(main, here.checkoutId)))
    valueOf(await store.unassign(here.projectId, a.id, here.checkoutId))
    expect(await store.read(here.projectId, a.id)).toEqual(before.read)
    expect(await store.access(here.projectId, a.id)).toEqual(before.access)
    expect(valueOf(await store.history(here.projectId, a.id))).toHaveLength(1)
    await store.close()
  })

  it('lehnt eine Arbeitskopie eines anderen Projekts und einen fremden Stand ab', async () => {
    const store = storeAt(path)
    const here = await bound(store, main)
    const foreign = await bound(store, { kind: 'git', path: '/b', folder: 'f-b', anchor: 'g-b', anchorPath: '/b/.git' })
    const a = await created(store, here.projectId, 'A')
    expect(
      await store.assign(here.projectId, a.id, { checkoutId: foreign.checkoutId, path: '/b', folder: 'f-b' })
    ).toEqual({ reason: 'invalid' })
    expect(await store.assign(foreign.projectId, a.id, at(main, here.checkoutId))).toEqual({ reason: 'not-found' })
    expect(valueOf(await store.assignments(foreign.projectId))).toEqual([])
    await store.close()
  })

  it('behält die Zuordnung beim Archivieren des Stands und beim Wiederbelegen des Pfads', async () => {
    const store = storeAt(path)
    const here = await bound(store, main)
    const other = await bound(store, tree)
    const a = await created(store, here.projectId, 'A')
    valueOf(await store.assign(here.projectId, a.id, at(tree, other.checkoutId)))
    valueOf(await store.setState(here.projectId, a.id, 'archive'))
    // Eine neue Kopie am alten Pfad: ausdrücklich an das Projekt gebunden, die alte Bindung entfällt.
    const reused: Known = { ...tree, folder: 'f-neu' }
    expect(valueOf(await store.bind(reused))).toEqual({ kind: 'unclear', cause: 'path-reused' })
    const relinked = valueOf(await store.relink(reused, { kind: 'project', projectId: here.projectId }))
    expect(relinked.checkoutId).not.toBe(other.checkoutId)
    const [pair] = valueOf(await store.assignments(here.projectId))
    // Die Zuordnung bleibt bei der alten Kopie-ID mit ihrer Identität; sie geht nicht über.
    expect(pair).toMatchObject({ checkoutId: other.checkoutId, path: '/a/wt', folder: 'f-wt', state: 'archived' })
    await store.close()
  })

  it('hält die Zuordnung über einen Neustart und hebt einen Bestand der Fassung 6 an', async () => {
    const { projectId, id } = legacyStore(path, SCHEMA_STEPS.slice(0, 6), main, [entry])
    const store = storeAt(path)
    const here = await bound(store, main)
    expect(here.projectId).toBe(projectId)
    expect(valueOf(await store.assignments(projectId))).toEqual([])
    valueOf(await store.assign(projectId, id, at(main, here.checkoutId)))
    await store.close()
    const check = new DatabaseSync(path, { readOnly: true })
    expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_STEPS.length })
    check.close()
    const restarted = storeAt(path)
    expect(valueOf(await restarted.assignments(projectId))).toEqual([
      expect.objectContaining({ contextId: id, checkoutId: here.checkoutId, path: '/a/main' })
    ])
    await restarted.close()
  })
})
