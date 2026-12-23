// Ticket 14: get_docs über den echten MCP-Prozess, das Gateway, Doku, Katalog, Veröffentlichungsprüfung und den
// Controller über dem Speicher. Jedes Beispiel je Stufe und jeder Prüffall des Skills läuft mit genau den
// dokumentierten Aufrufen; der Skill steht nur eingeschaltet in der Anweisung des Servers.
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runInteractionsServer, SERVER_INSTRUCTIONS } from '@src/main/adapters/interactions-mcp/server-run'
import {
  createCatalog,
  createDocs,
  createPublication,
  createStoredController,
  repeatsInController,
  type StoredController
} from '@src/main/interaction-mcp'
import { LEVEL_EXAMPLES, type DocCall } from '@src/shared/interactions/docs/examples'
import { SKILL_CASES } from '@src/shared/interactions/docs/skill'
import { eventIdFrom, interactionIdFrom, type InteractionId } from '@src/shared/interactions/ids'
import { INTERACTIONS_SKILL_VARIABLE } from '@src/shared/interactions/mcp'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { fakePackageDrafts } from '../../../fakes/package-drafts'
import { startHarness, type Harness } from './harness'

const T0 = Date.parse('2026-12-19T10:00:00Z')
let controller: StoredController
let harness: Harness

beforeEach(async () => {
  let ids = 0
  let events = 0
  controller = createStoredController(
    {
      now: () => T0,
      newId: () => interactionIdFrom(`i${++ids}`)!,
      newEventId: () => eventIdFrom(`e${++events}`)!
    },
    memoryInteractionStore(() => T0).store
  )
  const publication = createPublication({
    controller,
    drafts: fakePackageDrafts(),
    repeats: repeatsInController(controller)
  })
  harness = await startHarness(createDocs({ controller: createCatalog({ controller: publication }) }))
})

afterEach(async () => {
  controller.dispose()
  await harness.dispose()
})

/** Setzt die Platzhalter der Doku ein: `<id>` aus der Anlage, `<sequence>` aus dem gelesenen Ereignis. */
function filled(call: DocCall, id: string, sequence: number): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(call.arguments).map(([key, value]) => [
      key,
      value === '<id>' ? id : value === '<sequence>' ? sequence : value
    ])
  )
}

describe('get_docs über MCP', () => {
  it('liefert das Verzeichnis und einzelne Themen, weist fremde Pfade und Hauptversionen ab', async () => {
    const agent = await harness.agent()
    const { tools } = await agent.client.listTools()
    const docs = tools.find((tool) => tool.name === 'get_docs')!
    expect(docs.inputSchema.properties?.['path']).toMatchObject({ enum: expect.arrayContaining(['skill']) })
    const index = await agent.call('get_docs')
    expect(index).toMatchObject({ isError: false, structured: { contract: 1, path: 'index' } })
    expect((await agent.call('get_docs', { path: 'events' })).structured).toMatchObject({ path: 'events' })
    expect(await agent.call('get_docs', { path: 'quick/kanban' })).toMatchObject({
      isError: true,
      structured: { reason: 'invalid_input', path: '/path' }
    })
    expect(await agent.call('get_docs', { path: 'events', majorVersion: 2 })).toMatchObject({
      isError: true,
      structured: { reason: 'unsupported', path: '/majorVersion' }
    })
  })

  it.each(LEVEL_EXAMPLES)('$level: das Beispiel läuft mit den dokumentierten Aufrufen', async (documented) => {
    const agent = await harness.agent()
    const read = await agent.call('get_docs', { path: `examples/${documented.level}` })
    const { example } = read.structured as { example: typeof documented }
    const created = await agent.call(example.call.name, example.call.arguments)
    expect(created, JSON.stringify(created.structured)).toMatchObject({ isError: false, structured: { version: 1 } })
    const id = created.structured['interactionId'] as InteractionId
    expect((await agent.call('get_state', { interactionId: id })).structured).toMatchObject({ level: example.level })
    // Der Nutzer antwortet im App-Rahmen wie im Beispiel; der Agent wartet und quittiert wie dokumentiert.
    const sent = controller.submit(id, { eventId: 'klick-1', version: 1, kind: 'answer', payload: example.answer })
    expect(sent).toHaveProperty('value')
    const [wait, ack] = example.next
    const waited = await agent.call(wait!.name, filled(wait!, id, 0))
    expect(waited.structured).toMatchObject({ event: { kind: 'answer', payload: example.answer, sequence: 1 } })
    const acked = await agent.call(ack!.name, filled(ack!, id, 1))
    expect(acked).toMatchObject({ isError: false, structured: { acknowledged: 1 } })
  })

  it('jeder Prüffall des Skills mit Seite läuft mit seinem Aufruf', async () => {
    const agent = await harness.agent()
    for (const each of SKILL_CASES) {
      if (each.form === 'conversation') continue
      const created = await agent.call(each.call.name, each.call.arguments)
      expect(created.isError, `${each.id}: ${created.text}`).toBe(false)
    }
  })
})

describe('Skill in der Anweisung des Servers', () => {
  async function instructionsWith(env: Record<string, string | undefined>) {
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
    const ended = runInteractionsServer({ env, transport: serverSide, pid: 7, ppid: 3, cwd: '/projekt' })
    const client = new Client({ name: 'test', version: '1.0.0' })
    await client.connect(clientSide)
    const instructions = client.getInstructions()
    await client.close()
    await ended
    return instructions
  }

  it('nennt den Skill nur eingeschaltet; ausgeschaltet bleibt die Anweisung wie ohne Skill', async () => {
    const on = await instructionsWith({ [INTERACTIONS_SKILL_VARIABLE]: '1' })
    expect(on).toContain(SERVER_INSTRUCTIONS)
    expect(on).toContain('get_docs {"path":"skill"}')
    expect(await instructionsWith({})).toBe(SERVER_INSTRUCTIONS)
    expect(await instructionsWith({ [INTERACTIONS_SKILL_VARIABLE]: '0' })).toBe(SERVER_INSTRUCTIONS)
  })
})
