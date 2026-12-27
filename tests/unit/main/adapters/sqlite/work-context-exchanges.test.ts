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

const here: Exclude<CheckoutFacts, { kind: 'unreadable' }> = {
  kind: 'git',
  path: '/a',
  folder: 'f-a',
  anchor: 'g-a',
  anchorPath: '/a/.git'
}
const checkout = crypto.randomUUID()
const storeAt = (path: string): WorkContextStore => {
  const execute = workContextDatabase(path)
  return workContextClient(async (request) => execute(structuredClone(request)))
}
const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}
async function created(store: WorkContextStore) {
  const bound = valueOf(await store.bind(here))
  if (bound.kind !== 'bound') throw new Error('nicht gebunden')
  const entries = [
    { id: crypto.randomUUID(), section: 'goal', text: 'Ziel' },
    { id: crypto.randomUUID(), section: 'notes', text: 'Kundendaten' }
  ]
  const draft = { operationId: crypto.randomUUID(), title: 'Export', entries, provenance: { origin: 'user' } as const }
  const { id } = valueOf(await store.create(bound.projectId, draft))
  const right = { section: 'goal', role: 'read' as const, confirm: false, export: true }
  valueOf(await store.setSectionRight(bound.projectId, id, right))
  return { projectId: bound.projectId, id }
}
const attempt = { revision: 1, sections: ['goal'], derivations: [], digest: '0123456789abcdef', previous: 'absent' }

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Austauschfassungen im Bestand (Ticket 67)', { timeout: 30_000 }, () => {
  let directory: string
  let path: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-austausch-'))
    path = join(directory, 'work-contexts.sqlite')
  })
  afterEach(async () => rm(directory, { force: true, recursive: true }))

  it('liefert nur exportierbare Abschnitte und merkt sich die Basis über einen Neustart ohne Text', async () => {
    const store = storeAt(path)
    const { projectId, id } = await created(store)
    const material = valueOf(await store.exchangeMaterial(projectId, id, checkout))
    expect(material.sections.map((section) => section.section)).toEqual(['goal'])
    expect(JSON.stringify(material)).not.toContain('Kundendaten')
    valueOf(await store.beginExchange(projectId, id, checkout, attempt))
    // Nie zwei offene Versuche zugleich: erst abgleichen.
    expect(await store.beginExchange(projectId, id, checkout, attempt)).toEqual({ reason: 'stale' })
    valueOf(await store.settleExchange(projectId, id, checkout, { kind: 'written', version: 'v1' }))
    await store.close()
    const restarted = storeAt(path)
    const record = valueOf(await restarted.exchangeMaterial(projectId, id, checkout)).record
    expect(record).toMatchObject({ checkoutId: checkout, base: { revision: 1, sections: ['goal'], version: 'v1' } })
    expect(record?.pending).toBeUndefined()
    await restarted.close()
    const check = new DatabaseSync(path, { readOnly: true })
    expect(JSON.stringify(check.prepare('SELECT * FROM exchanges').all())).not.toContain('Ziel')
    check.close()
  })

  it('verwirft einen Versuch, ohne die Basis zu ändern', async () => {
    const store = storeAt(path)
    const { projectId, id } = await created(store)
    valueOf(await store.beginExchange(projectId, id, checkout, attempt))
    valueOf(await store.settleExchange(projectId, id, checkout, { kind: 'dropped' }))
    expect(valueOf(await store.exchangeMaterial(projectId, id, checkout)).record).toEqual({
      checkoutId: checkout,
      updated: expect.any(Number)
    })
    await store.close()
  })

  it('hebt einen Bestand der vorigen Fassung an', async () => {
    const step = SCHEMA_STEPS.findIndex((statements) =>
      statements.some((sql) => sql.includes('CREATE TABLE exchanges'))
    )
    const { projectId, id } = legacyStore(path, SCHEMA_STEPS.slice(0, step), here, [])
    const store = storeAt(path)
    valueOf(await store.bind(here))
    expect(valueOf(await store.exchangeMaterial(projectId, id, checkout)).record).toBeUndefined()
    await store.close()
    const check = new DatabaseSync(path, { readOnly: true })
    expect(check.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_STEPS.length })
    check.close()
  })
})
