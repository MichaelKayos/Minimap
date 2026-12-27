import { copyFile, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'

vi.mock('@src/main/adapters/sqlite/work-context-worker?modulePath', () => ({ default: '' }))

const main: CheckoutFacts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' }
const entry = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'notes', text: 'Ziel' }
const agent = { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' } as const
const valueOf = <T>(reply: { value: T } | { reason: string }): T => {
  if (!('value' in reply)) throw new Error(reply.reason)
  return reply.value
}

function storeAt(path: string, start = Date.now()): WorkContextStore {
  const execute = workContextDatabase(path)
  let now = start
  return workContextClient(
    async (request) => execute(structuredClone(request)),
    () => now++
  )
}

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Rücksicherung eines älteren Bestands (P1-6, S-61; ADR 0028)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  let backup: string
  let projectId: string
  let kept: string
  let gone: string
  let grantId: string

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-restore-'))
    path = join(directory, 'work-contexts.sqlite')
    backup = join(directory, 'sicherung.sqlite')
    const store = storeAt(path)
    const bound = valueOf(await store.bind(main))
    if (bound.kind !== 'bound') throw new Error('nicht gebunden')
    projectId = bound.projectId
    const create = async (title: string) =>
      valueOf(
        await store.create(projectId, {
          operationId: crypto.randomUUID(),
          title,
          entries: [entry],
          provenance: { origin: 'user' }
        })
      ).id
    kept = await create('Bleibt')
    gone = await create('Gelöscht')
    grantId = valueOf(await store.grant(projectId, kept, { scope: 'durable', use: 'source', recipient: agent })).id
    await store.close()
    // Die Sicherung entsteht vor Löschen und Widerruf.
    await copyFile(path, backup)
  })
  afterEach(() => rm(directory, { force: true, recursive: true }))

  async function removeThenRestore() {
    const store = storeAt(path)
    const scope = valueOf(await store.deletionScope(projectId, gone))
    valueOf(await store.deleteContext(projectId, gone, scope))
    valueOf(await store.revoke(projectId, kept, grantId))
    await store.close()
    for (const name of await readdir(directory))
      if (name.endsWith('-wal') || name.endsWith('-shm')) await rm(join(directory, name))
    await copyFile(backup, path)
  }

  it('bringt nach dem Zurückspielen weder gelöschte Stände noch widerrufene Freigaben zurück', async () => {
    await removeThenRestore()
    const store = storeAt(path)
    expect(valueOf(await store.list(projectId)).map((item) => item.id)).toEqual([kept])
    expect(await store.read(projectId, gone)).toEqual({ reason: 'not-found' })
    const grants = valueOf(await store.access(projectId, kept)).grants
    expect(grants).toEqual([expect.objectContaining({ id: grantId, revoked: expect.any(Number) })])
    // Auch die Wiederanlage durch einen verspäteten Vorgang bleibt ausgeschlossen: Der Löschstand ist zurück.
    expect(await store.deletionScope(projectId, gone)).toEqual({ reason: 'not-found' })
    // Die Oberfläche erfährt, dass Minimap erneut gelöscht und widerrufen hat: nur Zahlen, keine Namen.
    expect(valueOf(await store.storeInfo())).toEqual({
      bytes: expect.any(Number),
      restored: { contexts: 1, grants: 1 }
    })
    await store.close()
  })

  it('öffnet ohne Merkdatei oder mit einem Bestand, der ihr voraus ist, wie gewohnt', async () => {
    const fresh = storeAt(path)
    expect(valueOf(await fresh.list(projectId))).toHaveLength(2)
    expect(valueOf(await fresh.storeInfo()).restored).toEqual({ contexts: 0, grants: 0 })
    await fresh.close()
    // Ein Bestand, der der Merkdatei voraus ist, ist kein zurückgespielter.
    const later = storeAt(path)
    valueOf(await later.revoke(projectId, kept, grantId))
    valueOf(
      await later.update(projectId, kept, {
        operationId: crypto.randomUUID(),
        base: 1,
        changes: [{ kind: 'edit', id: entry.id, text: 'später' }],
        provenance: { origin: 'user' }
      })
    )
    await later.close()
    const again = storeAt(path)
    expect(valueOf(await again.list(projectId))).toHaveLength(2)
    expect(valueOf(await again.read(projectId, kept)).entries[0]?.text).toBe('später')
    await again.close()
  })
})

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Keine altersbedingte Löschung, Platzbedarf als Wert (S-60; ADR 0028)', { timeout: 30_000 }, () => {
  let directory: string
  afterEach(() => rm(directory, { force: true, recursive: true }))

  it('behält Stände und Versionen mit Zeitpunkten vor Jahren nach dem Wiederöffnen und nennt den Platzbedarf', async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-alt-'))
    const path = join(directory, 'work-contexts.sqlite')
    const years = 6 * 365 * 24 * 60 * 60 * 1000
    const old = storeAt(path, Date.now() - years)
    const bound = valueOf(await old.bind(main))
    if (bound.kind !== 'bound') throw new Error('nicht gebunden')
    const { projectId } = bound
    const { id } = valueOf(
      await old.create(projectId, {
        operationId: crypto.randomUUID(),
        title: 'Alt',
        entries: [entry],
        provenance: { origin: 'user' }
      })
    )
    valueOf(
      await old.update(projectId, id, {
        operationId: crypto.randomUUID(),
        base: 1,
        changes: [{ kind: 'edit', id: entry.id, text: 'Zweite Fassung' }],
        provenance: { origin: 'user' }
      })
    )
    await old.close()
    const today = storeAt(path)
    expect(valueOf(await today.list(projectId)).map((item) => item.id)).toEqual([id])
    expect(valueOf(await today.history(projectId, id)).length).toBeGreaterThanOrEqual(2)
    expect(valueOf(await today.read(projectId, id)).entries[0]?.text).toBe('Zweite Fassung')
    expect(valueOf(await today.storeInfo()).bytes).toBeGreaterThan(0)
    await today.close()
  })
})
