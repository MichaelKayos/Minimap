import { mkdtemp, rm } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'

vi.mock('@src/main/adapters/sqlite/work-context-worker?modulePath', () => ({ default: '' }))

const main: CheckoutFacts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' }
const entry = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'notes', text: 'Ziel' }

function storeAt(path: string): WorkContextStore {
  const execute = workContextDatabase(path)
  let now = 1000
  return workContextClient(
    async (request) => execute(structuredClone(request)),
    () => now++
  )
}
const valueOf = <T>(reply: { value: T } | { reason: string }): T => {
  if (!('value' in reply)) throw new Error(reply.reason)
  return reply.value
}

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Eine beschädigte Zeile in der Liste der Arbeitsstände (S-03)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  let projectId: string
  let ids: string[]
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-damaged-'))
    path = join(directory, 'work-contexts.sqlite')
    const store = storeAt(path)
    const bound = valueOf(await store.bind(main))
    if (bound.kind !== 'bound') throw new Error('nicht gebunden')
    projectId = bound.projectId
    ids = []
    for (const title of ['Heil', 'Kaputt', 'Archiv heil', 'Archiv kaputt']) {
      const made = await store.create(projectId, {
        operationId: crypto.randomUUID(),
        title,
        entries: [entry],
        provenance: { origin: 'user' }
      })
      ids.push(valueOf(made).id)
    }
    for (const id of ids.slice(2)) valueOf(await store.setState(projectId, id, 'archive'))
    await store.close()
  })
  afterEach(() => rm(directory, { force: true, recursive: true }))

  function damage(sql: string, id: string) {
    const db = new DatabaseSync(path)
    db.prepare(sql).run(id)
    db.close()
  }

  it('zeigt die übrigen Stände und den beschädigten als „beschädigt“, ohne seinen Inhalt', async () => {
    damage("UPDATE contexts SET state='kaputt' WHERE contextId=?", ids[1] ?? '')
    damage("UPDATE revisions SET title='A'||char(0)||'B' WHERE contextId=?", ids[3] ?? '')
    const store = storeAt(path)
    const listed = valueOf(await store.list(projectId))
    expect(listed.map((item) => [item.id, item.title, item.damaged])).toEqual([
      [ids[0], 'Heil', undefined],
      [ids[1], 'Kaputt', true]
    ])
    const archived = valueOf(await store.list(projectId, undefined, true))
    expect(archived.map((item) => [item.id, item.title, item.damaged])).toEqual([
      [ids[2], 'Archiv heil', undefined],
      [ids[3], '', true]
    ])
    // Der beschädigte Stand selbst bleibt beim Öffnen beschädigt; nichts wird ersetzt.
    expect(await store.read(projectId, ids[1] ?? '')).toEqual({ reason: 'corrupt' })
    await store.close()
  })

  it('verschweigt einem Agenten einen beschädigten Stand, statt ihn aufzulisten', async () => {
    const agent = { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' } as const
    const granting = storeAt(path)
    for (const id of ids.slice(0, 2))
      valueOf(await granting.grant(projectId, id, { scope: 'session', use: 'source', recipient: agent }))
    await granting.close()
    damage("UPDATE contexts SET state='kaputt' WHERE contextId=?", ids[1] ?? '')
    const store = storeAt(path)
    const listed = valueOf(await store.list(projectId, { recipient: agent, at: 2000 }))
    expect(listed.map((item) => item.id)).toEqual([ids[0]])
    await store.close()
  })
})
