import { mkdtemp, rm } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import { SCHEMA_STEPS, type SchemaSteps } from '@src/main/adapters/sqlite/work-context-schema'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { legacyStore } from './legacy-store'

const facts: CheckoutFacts = { kind: 'git', path: '/a/main', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/main/.git' }
const entry = { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'notes', text: 'Ziel' }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto-a' }

function storeAt(path: string, steps: SchemaSteps = SCHEMA_STEPS): WorkContextStore {
  const execute = workContextDatabase(path, steps)
  let now = 1000
  return workContextClient(
    async (request) => execute(structuredClone(request)),
    () => now++
  )
}

/** Ein Projekt mit einem Stand. */
async function seeded(store: WorkContextStore) {
  const bound = await store.bind(facts)
  if (!('value' in bound) || bound.value.kind !== 'bound') throw new Error('nicht gebunden')
  const made = await store.create(bound.value.projectId, {
    operationId: crypto.randomUUID(),
    title: 'Stand',
    entries: [entry],
    provenance: { origin: 'user' }
  })
  if (!('value' in made)) throw new Error('nicht angelegt')
  return { projectId: bound.value.projectId, id: made.value.id }
}

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Abschnittsrechte und Freigaben im Bestand (Ticket 51)', { timeout: 30_000 }, () => {
  let directory: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-work-context-access-'))
  })
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true })
  })

  it('hebt einen Bestand der Fassung 2 an: Inhalte bleiben, Abschnitte ohne Rechte sind privat', async () => {
    const path = join(directory, 'db.sqlite')
    const { projectId, id } = legacyStore(path, SCHEMA_STEPS.slice(0, 2), facts, [entry])
    const store = storeAt(path)
    expect(await store.access(projectId, id)).toEqual({ value: { sections: [], grants: [] } })
    const as = { recipient: agent, at: 5000 }
    expect(await store.read(projectId, id, as)).toEqual({ reason: 'denied', cause: 'no-grant' })
    expect(await store.read(projectId, id)).toMatchObject({ value: { entries: [entry] } })
    await store.close()
    const check = new DatabaseSync(path)
    expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_STEPS.length })
    check.close()
  })

  it('behält Rechte und Widerruf über einen Neustart, getrennt von den Revisionen', async () => {
    const path = join(directory, 'db.sqlite')
    const store = storeAt(path)
    const { projectId, id } = await seeded(store)
    const right = { section: 'notes', role: 'edit' as const, confirm: true, export: true }
    await store.setSectionRight(projectId, id, right)
    const grant = await store.grant(projectId, id, { scope: 'session', use: 'target', recipient: agent })
    if (!('value' in grant)) throw new Error('nicht freigegeben')
    await store.revoke(projectId, id, grant.value.id)
    await store.close()
    const again = storeAt(path)
    expect(await again.access(projectId, id)).toEqual({
      value: { sections: [right], grants: [{ ...grant.value, revoked: expect.any(Number) }] }
    })
    expect(await again.check(projectId, id, { recipient: agent, at: 9000 }, 'read', 'notes')).toEqual({
      reason: 'denied',
      cause: 'revoked'
    })
    expect(await again.history(projectId, id)).toMatchObject({ value: [{ revision: 1 }] })
    await again.close()
  })

  it('lehnt Rechte und Freigaben für fremde oder fehlende Stände und ungültige Eingaben ab', async () => {
    const store = storeAt(':memory:')
    const { projectId, id } = await seeded(store)
    const other = crypto.randomUUID()
    const right = { section: 'notes', role: 'read' as const, confirm: false, export: false }
    expect(await store.setSectionRight(other, id, right)).toEqual({ reason: 'not-found' })
    expect(await store.grant(projectId, other, { scope: 'durable', use: 'target', recipient: agent })).toEqual({
      reason: 'not-found'
    })
    expect(await store.revoke(projectId, id, crypto.randomUUID())).toEqual({ reason: 'not-found' })
    expect(await store.setSectionRight(projectId, id, { ...right, section: 'Groß' })).toEqual({ reason: 'invalid' })
    expect(await store.read(projectId, id, { recipient: { kind: 'unclear', cause: 'nope' } } as never)).toEqual({
      reason: 'invalid'
    })
    expect(await store.check(other, id, { recipient: agent, at: 1 }, 'read')).toEqual({ reason: 'not-found' })
    await store.close()
  })
})
