import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'
import type { RelinkTarget } from '@src/shared/work-contexts/relink'

const main: CheckoutFacts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' }
const linked: CheckoutFacts = { ...main, path: '/a/wt', folder: 'f-wt' }
/** Derselbe Ordner samt Repository an neuem Ort. */
const moved: CheckoutFacts = { ...main, path: '/z/main', anchorPath: '/z/main/.git' }
/** Am alten Pfad ein frischer Klon: anderer Ordner, anderer Git-Ordner. */
const reused: CheckoutFacts = {
  kind: 'git',
  path: '/a/main',
  folder: 'f-neu',
  anchor: 'g-neu',
  anchorPath: '/a/main/.git'
}
const other: CheckoutFacts = { kind: 'git', path: '/b/main', folder: 'f-b', anchor: 'g-b', anchorPath: '/b/main/.git' }

/** Dasselbe Repository auf einem Laufwerk mit dieser Nummer. */
const on = (device: number, path: string, folder: number): CheckoutFacts => ({
  kind: 'git',
  path,
  folder: `${device}:${folder}:1796`,
  anchor: `${device}:8:1796`,
  anchorPath: '/a/main/.git'
})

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
async function projectWithContext(store: WorkContextStore, facts: CheckoutFacts) {
  const bound = valueOf(await store.bind(facts))
  if (bound.kind !== 'bound') throw new Error('nicht gebunden')
  const made = valueOf(
    await store.create(bound.projectId, {
      operationId: crypto.randomUUID(),
      title: 'Stand',
      entries: [],
      provenance: { origin: 'user' }
    })
  )
  return { projectId: bound.projectId, id: made.id, checkoutId: bound.checkoutId }
}

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Manuelle Wiederverknüpfung (Ticket 57, offener Punkt aus 49)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-work-context-relink-'))
    path = join(directory, 'db.sqlite')
  })
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true })
  })

  it.each([
    ['moved', moved, 'project'],
    ['moved', moved, 'new'],
    ['path-reused', reused, 'project'],
    ['path-reused', reused, 'new']
  ] as const)(
    'bindet bei %s ausdrücklich an %s; danach und nach einem Neustart bekannt',
    async (cause, facts, kind) => {
      const store = storeAt(path)
      const first = await projectWithContext(store, main)
      const second = await projectWithContext(store, other)
      expect(await store.bind(facts)).toEqual({ value: { kind: 'unclear', cause } })
      const choices = valueOf(await store.projects(facts))
      expect(choices.cause).toBe(cause)
      expect(choices.projects[0]).toMatchObject({ projectId: first.projectId, suggested: true, contexts: 1 })
      expect(choices.projects.map((item) => item.projectId)).toContain(second.projectId)
      const target: RelinkTarget = kind === 'new' ? { kind: 'new' } : { kind: 'project', projectId: first.projectId }
      const bound = valueOf(await store.relink(facts, target))
      if (kind === 'project') expect(bound.projectId).toBe(first.projectId)
      else expect(bound.projectId).not.toBe(first.projectId)
      // Ein umgezogener Ordner behält seine Kopie-ID; Stände bleiben, wo sie waren.
      if (cause === 'moved') expect(bound.checkoutId).toBe(first.checkoutId)
      expect(valueOf(await store.list(first.projectId))).toHaveLength(1)
      await store.close()
      const again = storeAt(path)
      expect(await again.bind(facts)).toEqual({ value: bound })
      expect(valueOf(await again.bind(other))).toMatchObject({ projectId: second.projectId })
      expect(await again.relink(facts, target)).toEqual({ reason: 'stale' })
      await again.close()
    }
  )

  it('lässt neue Worktrees des Repositorys dem gewählten Projekt beitreten und die anderen bekannt', async () => {
    const store = storeAt(path)
    const first = await projectWithContext(store, main)
    const worktree = valueOf(await store.bind(linked))
    const target = await projectWithContext(store, other)
    valueOf(await store.relink(reused, { kind: 'project', projectId: target.projectId }))
    expect(valueOf(await store.bind({ ...reused, path: '/a/wt2', folder: 'f-wt2' }))).toMatchObject({
      kind: 'bound',
      projectId: target.projectId
    })
    expect(valueOf(await store.bind(other))).toMatchObject({ projectId: target.projectId })
    // Der Worktree des alten Repositorys hat seinen eigenen Anker und bleibt beim alten Projekt.
    expect(valueOf(await store.bind(linked))).toEqual(worktree)
    expect(valueOf(await store.list(first.projectId))).toHaveLength(1)
    await store.close()
  })

  it('behält Projekt und Arbeitskopien, wenn das Laufwerk nach einem Neustart eine andere Nummer hat', async () => {
    const store = storeAt(path)
    const first = await projectWithContext(store, on(2050, '/a/main', 7))
    const { id: _id, ...bound } = first
    // Zuerst ein neuer Worktree: Er tritt bei, statt ein zweites Projekt zu beginnen.
    expect(valueOf(await store.bind(on(2066, '/a/wt', 9)))).toMatchObject({ projectId: first.projectId })
    for (const device of [2066, 2066, 2050])
      expect(valueOf(await store.bind(on(device, '/a/main', 7)))).toEqual({ kind: 'bound', ...bound })
    expect(valueOf(await store.list(first.projectId))).toHaveLength(1)
    await store.close()
  })

  it('erkennt den Hauptordner auch, wenn unter der neuen Nummer schon ein zweites Projekt entstand', async () => {
    const store = storeAt(path)
    const first = await projectWithContext(store, on(2050, '/a/main', 7))
    const second = crypto.randomUUID()
    const database = new DatabaseSync(path)
    database.prepare("INSERT INTO projects VALUES(?,'git','2066:8:1796','/a/main/.git',2)").run(second)
    database.close()
    expect(valueOf(await store.bind(on(2066, '/a/main', 7)))).toMatchObject({
      projectId: first.projectId,
      checkoutId: first.checkoutId
    })
    expect(valueOf(await store.bind(on(2066, '/a/wt', 9)))).toMatchObject({ projectId: second })
    await store.close()
  })

  it('verknüpft nichts ohne unklaren Befund, ohne lesbare Fakten oder mit unbekanntem Projekt', async () => {
    const store = storeAt(path)
    await projectWithContext(store, main)
    expect(await store.projects(main)).toEqual({ reason: 'stale' })
    expect(await store.relink(main, { kind: 'new' })).toEqual({ reason: 'stale' })
    expect(await store.projects({ kind: 'unreadable' })).toEqual({ reason: 'invalid' })
    expect(await store.relink({ kind: 'unreadable' }, { kind: 'new' })).toEqual({ reason: 'invalid' })
    expect(await store.relink(moved, { kind: 'project', projectId: crypto.randomUUID() })).toEqual({
      reason: 'not-found'
    })
    expect(await store.bind(moved)).toEqual({ value: { kind: 'unclear', cause: 'moved' } })
    await store.close()
  })
})
