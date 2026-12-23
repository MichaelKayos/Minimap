/**
 * Der MCP-Server `minimap-interactions` über stdio-Protokoll und echte Pipe mit
 * dem Test-Controller (agent-driven-interactions/02): alle auffindbaren
 * Werkzeuge, Ergebnis und Fehler in derselben Form, fremde Sessions, Läufe
 * und Principals abgewiesen, Abbruch ohne Ablehnung und ohne Zustandsänderung.
 */
import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { INTERACTION_TOOLS } from '@src/shared/interactions/mcp'
import { fakeInteractionController, type FakeInteractionController } from '../../../fakes/interaction-controller'
import { choice, sessionA, sessionB, startHarness, until, type Harness } from './harness'

let fake: FakeInteractionController
let harness: Harness

beforeEach(async () => {
  fake = fakeInteractionController()
  harness = await startHarness(fake)
})

afterEach(async () => {
  await harness.dispose()
})

describe('Werkzeuge über stdio', () => {
  it('listet genau die Werkzeuge des Servers mit Objektschema', async () => {
    const agent = await harness.agent()
    const { tools } = await agent.client.listTools()
    expect(tools.map((tool) => tool.name)).toEqual([...INTERACTION_TOOLS])
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe('object')
      expect(tool.description).toBeTruthy()
    }
    const create = tools.find((tool) => tool.name === 'create_interaction')!
    expect(create.inputSchema.required).toEqual(['requestKey', 'content'])
  })

  it('nimmt Teilersetzungen in update_interaction an; content ist dort nicht mehr Pflicht (Ticket 17)', async () => {
    const agent = await harness.agent()
    const { tools } = await agent.client.listTools()
    const update = tools.find((tool) => tool.name === 'update_interaction')!
    expect(update.inputSchema.required).not.toContain('content')
    expect(update.inputSchema.properties?.['sections']).toMatchObject({ type: 'array' })
    const created = await agent.call('create_interaction', choice('nav-1'))
    const sections = [{ sectionId: 'top', content: { label: 'Oben' } }]
    const args = { requestKey: 'nav-2', interactionId: created.structured['interactionId'], baseVersion: 1, sections }
    expect((await agent.call('update_interaction', args)).isError).toBe(false)
    expect(fake.calls.at(-1)?.request).toMatchObject({ tool: 'update_interaction', input: { sections } })
  })

  it('ruft jedes Werkzeug am Test-Controller auf; Ergebnis als structuredContent und gleicher JSON-Text', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', choice('nav-1'))
    expect(created.isError).toBe(false)
    expect(created.structured).toMatchObject({ interactionId: 'fake-1', version: 1, state: 'pending', cursor: 0 })
    const id = created.structured['interactionId']
    const inputs: Record<string, Record<string, unknown>> = {
      get_capabilities: {},
      update_interaction: { requestKey: 'nav-2', interactionId: id, baseVersion: 1, content: { type: 'note' } },
      wait_for_response: { interactionId: id, afterSequence: 0 },
      get_response: { interactionId: id, afterSequence: 0 },
      get_state: { interactionId: id },
      list_interactions: {},
      close_interaction: { requestKey: 'nav-3', interactionId: id, revision: 1, reason: 'cancelled' },
      list_templates: { query: 'decide' },
      get_docs: { path: 'quickstart' },
      define_component: {
        requestKey: 'nav-5',
        action: 'validate',
        definition: {
          id: 'nav.check',
          version: 1,
          title: 'Check',
          fields: [{ id: 'note', label: 'Note', kind: 'text' }]
        }
      }
    }
    for (const [name, args] of Object.entries(inputs)) {
      const reply = await agent.call(name, args)
      expect(reply.isError, name).toBe(false)
      expect(JSON.parse(reply.text), name).toEqual(reply.structured)
    }
    // Lesen und Anlegen aus dem Katalog: Der Ersatz kennt keine Vorlage und antwortet mit einem Werkzeugfehler.
    const template = { id: 'decision', version: 1 }
    for (const [name, args] of [
      ['get_template', template],
      ['create_from_template', { ...template, requestKey: 'nav-4' }]
    ] as const) {
      const reply = await agent.call(name, args)
      expect(reply.structured, name).toEqual({ reason: 'unsupported', path: '/id' })
    }
    expect(fake.calls.map((call) => call.request.tool).sort()).toEqual([...INTERACTION_TOOLS].sort())
    expect(new Set(fake.calls.map((call) => JSON.stringify(call.caller)))).toEqual(
      new Set([
        JSON.stringify({
          environmentId: harness.root,
          workdir: harness.root,
          principal: 'claude',
          sessionId: agent.grant.sessionId,
          runId: 'run-1'
        })
      ])
    )
  })

  it('meldet ungültige Eingaben als Werkzeugfehler mit Grund und Feldpfad, ohne den Controller zu fragen', async () => {
    const agent = await harness.agent()
    const reply = await agent.call('create_interaction', { requestKey: '-kaputt', content: { type: 'choice' } })
    const refused = { reason: 'invalid_input', path: '/requestKey', rule: 'pattern' }
    expect(reply).toEqual({ isError: true, structured: refused, text: JSON.stringify(refused) })
    const wait = await agent.call('wait_for_response', { interactionId: 'fake-1', afterSequence: 0, waitMs: 30_001 })
    expect(wait.structured).toEqual({ reason: 'invalid_input', path: '/waitMs', rule: 'out_of_range' })
    expect(fake.calls).toEqual([])
  })

  it('beantwortet ein unbekanntes Werkzeug mit einem JSON-RPC-Fehler, nicht mit einem Werkzeugfehler', async () => {
    const agent = await harness.agent()
    const error = await agent.call('delete_everything').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(McpError)
    expect((error as McpError).code).toBe(ErrorCode.InvalidParams)
  })
})

describe('Fremde Principals', () => {
  it('ein fremder Lauf kann eine bekannte ID weder lesen noch beantworten, wie bei einer unbekannten', async () => {
    const owner = await harness.agent()
    const created = await owner.call('create_interaction', choice('nav-1'))
    const id = created.structured['interactionId']
    const stranger = await harness.agent(sessionB, 'run-2')
    const unknown = { reason: 'unauthorized', path: '/interactionId' }
    const attempts: [string, Record<string, unknown>][] = [
      ['get_state', { interactionId: id }],
      ['get_response', { interactionId: id, afterSequence: 0 }],
      ['wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 50 }],
      ['update_interaction', { requestKey: 'x-1', interactionId: id, baseVersion: 1, content: { type: 'note' } }],
      ['close_interaction', { requestKey: 'x-2', interactionId: id, revision: 1, reason: 'cancelled' }]
    ]
    for (const [name, args] of attempts) {
      const foreign = await stranger.call(name, args)
      const missing = await stranger.call(name, { ...args, interactionId: 'gibt-es-nicht' })
      expect(foreign, name).toEqual({ isError: true, structured: unknown, text: JSON.stringify(unknown) })
      expect(missing, name).toEqual(foreign)
    }
    expect((await stranger.call('list_interactions')).structured).toEqual({ interactions: [] })
    expect((await owner.call('get_state', { interactionId: id })).structured).toMatchObject({
      state: 'pending',
      sequence: 0
    })
  })

  it('ein anderer Principal in derselben Session und Umgebung kann die ID weder lesen noch ändern noch auflisten', async () => {
    const owner = await harness.agent()
    const created = await owner.call('create_interaction', choice('nav-1'))
    const id = created.structured['interactionId']
    const other = await harness.agent(sessionA, 'run-1', harness.root, 'codex')
    expect(other.grant).toMatchObject({ sessionId: owner.grant.sessionId, environmentId: owner.grant.environmentId })
    const unknown = { reason: 'unauthorized', path: '/interactionId' }
    for (const [name, args] of [
      ['get_state', { interactionId: id }],
      ['get_response', { interactionId: id, afterSequence: 0 }],
      ['close_interaction', { requestKey: 'x-1', interactionId: id, revision: 1, reason: 'cancelled' }]
    ] as const) {
      expect((await other.call(name, args)).structured, name).toEqual(unknown)
    }
    expect((await other.call('list_interactions')).structured).toEqual({ interactions: [] })
    expect((await owner.call('get_state', { interactionId: id })).structured).toMatchObject({ state: 'pending' })
  })

  it('ein Token gilt einmal, nur im Ordner des Laufs und nur bis zum Ende des Laufs', async () => {
    const { token, grant } = harness.gateway.issue({
      environmentId: harness.root,
      root: harness.root,
      principal: 'claude',
      sessionId: sessionB,
      runId: 'run-3'
    })
    const first = await harness.agentWith(token, grant)
    expect((await first.call('get_capabilities')).isError).toBe(false)
    // Ein neu gestarteter Prozess desselben Laufs: verbraucht, nicht fremd.
    const replay = await harness.agentWith(token, grant)
    expect((await replay.call('get_capabilities')).structured).toEqual({ reason: 'unavailable' })
    const elsewhere = harness.gateway.issue({ ...grant, runId: 'run-4' })
    const outside = await harness.agentWith(elsewhere.token, elsewhere.grant, process.cwd())
    expect((await outside.call('get_capabilities')).structured).toEqual({ reason: 'unauthorized' })
    const missing = await harness.agentWith(undefined, grant)
    expect((await missing.call('get_capabilities')).structured).toEqual({ reason: 'unauthorized' })
    harness.gateway.revoke(grant.id)
    expect((await first.call('get_capabilities')).structured).toEqual({ reason: 'unauthorized' })
  })
})

describe('Abbruch des Wartens', () => {
  it('bricht der Agent den Aufruf ab, endet das Warten ohne Ablehnung und ohne Änderung', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', choice('nav-1'))
    const id = created.structured['interactionId']
    const stop = new AbortController()
    const waiting = agent.call(
      'wait_for_response',
      { interactionId: id, afterSequence: 0, waitMs: 30_000 },
      stop.signal
    )
    await until(() => fake.waiting() === 1)
    stop.abort()
    await expect(waiting).rejects.toThrow()
    await until(() => fake.aborted === 1)
    expect(fake.waiting()).toBe(0)
    const state = await agent.call('get_state', { interactionId: id })
    expect(state.structured).toMatchObject({ state: 'pending', revision: 1, sequence: 0 })
    expect(fake.calls.map((call) => call.request.tool)).toEqual([
      'create_interaction',
      'wait_for_response',
      'get_state'
    ])
  })

  it('endet der Lauf, endet sein Warten mit pending und unverändertem Cursor; danach ist jeder Aufruf abgewiesen', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', choice('nav-1'))
    const id = created.structured['interactionId']
    const waiting = agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 30_000 })
    await until(() => fake.waiting() === 1)
    harness.gateway.revoke(agent.grant.id)
    const ended = await waiting
    expect(ended.structured).toMatchObject({ interactionId: id, state: 'pending', cursor: 0 })
    expect(ended.structured).not.toHaveProperty('event')
    expect((await agent.call('get_state', { interactionId: id })).structured).toEqual({ reason: 'unauthorized' })
  })

  it('ein Warten hält andere Aufrufe derselben Verbindung nicht auf und endet mit der Antwort', async () => {
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', choice('nav-1'))
    const id = String(created.structured['interactionId'])
    const waiting = agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 30_000 })
    await until(() => fake.waiting() === 1)
    expect((await agent.call('get_state', { interactionId: id })).isError).toBe(false)
    fake.answer(id, { variant: 'side' })
    const answered = await waiting
    expect(answered.structured).toMatchObject({ cursor: 1, event: { kind: 'answer', payload: { variant: 'side' } } })
  })
})
