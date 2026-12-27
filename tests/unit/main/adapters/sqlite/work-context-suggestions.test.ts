import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { SCHEMA_STEPS } from '@src/main/adapters/sqlite/work-context-schema'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'
import { legacyStore } from './legacy-store'

type Known = Exclude<CheckoutFacts, { kind: 'unreadable' }>
const main: Known = { kind: 'folder', path: '/a', folder: 'f-a', anchor: 'd-a', anchorPath: '/a' }
const entry = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'decisions', text: 'SQLite' }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }
const right = { section: 'decisions', role: 'suggest', confirm: true, export: false }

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

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Vorschläge der Agenten im Bestand (Ticket 61)', { timeout: 30_000 }, () => {
  let dir: string
  let path: string
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'minimap-vorschlaege-'))
    path = join(dir, 'work-contexts.sqlite')
  })
  afterEach(async () => {
    await rm(dir, { force: true, recursive: true })
  })

  it('hebt einen Bestand der Fassung 7 an und hält offene Vorschläge über einen Neustart', async () => {
    const { projectId, id } = legacyStore(path, SCHEMA_STEPS.slice(0, 7), main, [entry], right)
    const store = storeAt(path)
    valueOf(await store.grant(projectId, id, { scope: 'session', use: 'target', recipient: agent }))
    const as = { recipient: agent, at: 5000 }
    const change = { kind: 'edit' as const, id: entry.id, text: 'Postgres' }
    const result = valueOf(
      await store.contribute(projectId, id, { operationId: crypto.randomUUID(), base: 1, changes: [change] }, as)
    )
    expect(result).toMatchObject({ revision: 1, applied: 0, suggestions: [{ entryId: entry.id, base: 1 }] })
    await store.close()
    const check = new DatabaseSync(path, { readOnly: true })
    expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_STEPS.length })
    check.close()
    const restarted = storeAt(path)
    expect(valueOf(await restarted.contributions(projectId, id)).suggestions).toEqual(result.suggestions)
    expect(valueOf(await restarted.read(projectId, id))).toMatchObject({ revision: 1, entries: [entry] })
    await restarted.close()
  })

  it('meldet einen beschädigten Vorschlag als `corrupt`, ohne den Stand anzufassen', async () => {
    const { projectId, id } = legacyStore(path, SCHEMA_STEPS.slice(0, 7), main, [entry], right)
    const store = storeAt(path)
    valueOf(await store.grant(projectId, id, { scope: 'session', use: 'target', recipient: agent }))
    const change = { kind: 'edit' as const, id: entry.id, text: 'Postgres' }
    valueOf(
      await store.contribute(
        projectId,
        id,
        { operationId: crypto.randomUUID(), base: 1, changes: [change] },
        { recipient: agent, at: 5000 }
      )
    )
    await store.close()
    const damage = new DatabaseSync(path)
    damage.exec("UPDATE suggestions SET change='{kaputt'")
    damage.close()
    const restarted = storeAt(path)
    expect(await restarted.contributions(projectId, id)).toEqual({ reason: 'corrupt' })
    expect(valueOf(await restarted.read(projectId, id))).toMatchObject({ revision: 1 })
    await restarted.close()
  })

  it('weist Eingaben außerhalb der Grenzen an der Portgrenze ab', async () => {
    const store = storeAt(':memory:')
    const ids = [crypto.randomUUID(), crypto.randomUUID()] as const
    const as = { recipient: agent, at: 1 }
    expect(await store.contribute(ids[0], ids[1], { operationId: 'x', base: 1, changes: [] }, as)).toEqual({
      reason: 'invalid'
    })
    expect(await store.accept(ids[0], ids[1], 'keine-id', { operationId: crypto.randomUUID() })).toEqual({
      reason: 'invalid'
    })
    expect(await store.reject(ids[0], ids[1], crypto.randomUUID())).toEqual({ reason: 'not-found' })
    expect(await store.reopenSuggestion(ids[0], ids[1], crypto.randomUUID())).toEqual({ reason: 'not-found' })
    await store.close()
  })
})
