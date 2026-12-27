import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'
import type { AgentRecipient } from '@src/shared/work-contexts/access'
import { baseContext, baseDigest } from '@src/shared/work-contexts/base-context'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'
import { selected, sourceDigest } from '@src/shared/work-contexts/sources'

const facts: CheckoutFacts = { kind: 'git', path: '/a', folder: 'f-a', anchor: 'g-a', anchorPath: '/a/.git' }
const agent: AgentRecipient = { kind: 'agent', session: 's1', instance: 'codex', agent: 'codex', account: 'konto' }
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

/** Ein Ziel mit bestätigtem Grundkontext und eine Quelle mit bestätigter Auswahl, beide vorgemerkt. */
async function reserved(store: WorkContextStore) {
  const bound = valueOf(await store.bind(facts))
  if (bound.kind !== 'bound') throw new Error('nicht gebunden')
  const { projectId } = bound
  const create = (title: string) =>
    store.create(projectId, {
      operationId: uuid(),
      title,
      entries: [{ id: uuid(), section: 'goal', text: `${title} bauen` }],
      provenance: { origin: 'user' },
      template: 'feature'
    })
  const target = valueOf(await create('Ziel'))
  const source = valueOf(await create('Quelle'))
  const [structure, access] = [
    valueOf(await store.structure(projectId, target.id)),
    valueOf(await store.access(projectId, target.id))
  ]
  const attached = {
    revision: target.revision,
    digest: baseDigest(baseContext(target.entries, structure, access.sections))
  }
  const link = { session: 's1', instance: 'codex', account: 'konto', origin: true, attached }
  valueOf(await store.attachSession(projectId, target.id, link))
  valueOf(
    await store.reserveContext(projectId, target.id, { session: 's1', recipient: agent, ...attached, commandId: 'c1' })
  )
  valueOf(await store.linkSource(projectId, 's1', source.id))
  const preview = valueOf(await store.sourcePreview(projectId, 's1', source.id))
  const keys = ['goal']
  const digest = sourceDigest(preview.revision, selected(preview.sections, keys))
  valueOf(
    await store.prepareSource(projectId, source.id, agent, { revision: preview.revision, sections: keys, digest })
  )
  valueOf(await store.reserveSources(projectId, agent, 'c1'))
  return { projectId }
}

let dir = ''
let path = ''
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'minimap-orphans-'))
  path = join(dir, 'work-contexts.sqlite')
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

// Ein Bestand anlegen und öffnen dauert unter Windows in CI länger als 5 s (bis 8 s gemessen).
describe('Vormerkungen aus einem früheren Lauf (Tickets 58 und 63; D22)', { timeout: 30_000 }, () => {
  it('rechnet Grundkontext und Quellen beim Öffnen als ungewiss ab; der Anhang geht nicht noch einmal hinaus', async () => {
    const store = storeAt(path)
    const { projectId } = await reserved(store)
    // Absturz zwischen Vormerkung und Abrechnung.
    await store.close()
    const again = storeAt(path)
    const links = valueOf(await again.sessionLinks(projectId))
    expect(links.uses.map((use) => use.outcome)).toEqual(['unclear'])
    expect(links.links[0]?.attached).toBeUndefined()
    const sources = valueOf(await again.sources(projectId, 's1'))
    expect(sources.uses.map((use) => use?.outcome)).toEqual(['unclear'])
    // Nichts mehr bereit: Der nächste Auftrag trägt weder Grundkontext noch Quelle.
    expect(valueOf(await again.reserveSources(projectId, agent, 'c2'))).toEqual({ kind: 'none' })
    await again.close()
  })
})
