/**
 * Was `search-catalog` über stdio sagt, wenn Minimap nicht antworten kann (agenten-zugriff/41, MCP41-1): denselben Grund
 * wie das eigene Werkzeug einer Operation und `call-operation`, nie einen Erfolg mit leerer oder fremder Liste. Der ganze
 * Katalog gilt ohne Antwort nur für `tools/list`, das keinen Grund nennen kann.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { callerScope, createAgentApiGate, createAgentDoor, createContributedOperations } from '@src/main/agent-api'
import { gateWhileOn } from '@src/main/app/agent-api-parts'
import type { AgentDoorClient } from '@src/main/ports/agent-api-door'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import { asObject } from '@src/shared/util/as-object'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { codex } from '@tests/support/agent-api-example'
import { refused, stdioClient } from '@tests/support/agent-api-faces'

const ending: (() => unknown)[] = []
afterEach(async () => {
  // Wer noch fragt, wartet sonst auf eine Uhr, die niemand mehr stellt.
  const ended = Promise.all(ending.splice(0).map((end) => end()))
  if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(60_000)
  await ended
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const connect = (door: AgentDoorClient) => stdioClient(door, {}, '/u', ending)

/** Der ausgelieferte Katalog hinter der Tür, mit dem Schalter `mcpServerMinimap`. */
async function running() {
  let on = true
  const handler = { scope: callerScope, run: async () => ({ reason: 'operation-failed' as const }) }
  const contributed = createContributedOperations(AGENT_OPERATIONS)
  contributed.add({ handlers: Object.fromEntries(AGENT_OPERATIONS.map(({ id }) => [id, handler])) })
  const check = vi.fn(() => ({ ok: true as const, level: 'control' as const }))
  const gate = gateWhileOn(createAgentApiGate({ operations: [], handlers: {}, access: { check }, contributed }), {
    on: () => on,
    onChange: () => ({ dispose: () => {} })
  })
  const door = memoryAgentDoor()
  const opened = await door.host.open(createAgentDoor({ gate, callerOf: () => codex }))
  if ('reason' in opened) throw new Error(opened.reason)
  return { door: door.client, opened, check, set: (next: boolean) => void (on = next) }
}

type Call = ReturnType<typeof connect>
const search = (call: Call, query = 'interactions') => call('search-catalog', { query })
const idsOf = (reply: unknown) => {
  const { operations } = asObject(asObject(reply)['result']) as { operations: { id: string }[] }
  return operations.map(({ id }) => id)
}

/** Alle drei Wege nennen denselben Grund. */
async function allRefuse(call: Call, reason: string) {
  expect(await call('catalog_list', {})).toEqual(refused(reason))
  expect(await call('call-operation', { operation: 'catalog.list' })).toEqual(refused(reason))
  expect(await search(call)).toEqual(refused(reason))
}

describe('search-catalog über stdio, wenn Minimap nicht antworten kann', () => {
  it('Schalter aus: server-disabled, ohne Frage nach dem Zugriff; wieder an: Treffer', async () => {
    const { door, check, set } = await running()
    const call = connect(door)
    set(false)
    await allRefuse(call, 'server-disabled')
    expect(check).not.toHaveBeenCalled()
    set(true)
    expect(idsOf(await search(call, 'catalog'))).toContain('catalog.list')
  })

  it('ein Wort ohne Treffer ist bei laufender App weiter ein Erfolg ohne Treffer', async () => {
    const { door } = await running()
    expect(idsOf(await search(connect(door), 'xyzzy'))).toEqual([])
    // Nur für eigene Läufe: Dieser Aufrufer sieht sie nicht.
    expect(idsOf(await search(connect(door))).filter((id) => id.startsWith('interactions.'))).toEqual([])
  })

  it('App aus, auch mitten in der Verbindung: app-not-running', async () => {
    await allRefuse(connect(memoryAgentDoor().client), 'app-not-running')
    const { door, opened } = await running()
    const call = connect(door)
    expect(idsOf(await search(call, 'catalog'))).toContain('catalog.list')
    opened.dispose()
    await allRefuse(call, 'app-not-running')
  })

  it('hängende Tür: derselbe Grund wie beim direkten Aufruf, die Suche nach fünf Sekunden', async () => {
    vi.useFakeTimers()
    // Die Fake-Timer von Vitest fassen `AbortSignal.timeout` nicht an.
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const late = new AbortController()
      setTimeout(() => late.abort(), ms)
      return late.signal
    })
    const door = memoryAgentDoor()
    await door.host.open(() => new Promise(() => {}))
    const call = connect(door.client)
    // Der Server wartet beim Start auf seine Anweisung.
    await vi.advanceTimersByTimeAsync(3_000)
    const found = search(call)
    const direct = call('catalog_list', {})
    await vi.advanceTimersByTimeAsync(5_000)
    expect(await Promise.race([found, 'offen'])).toEqual(refused('operation-failed'))
    await vi.advanceTimersByTimeAsync(30_000)
    expect(await direct).toEqual(await found)
  })

  it.each([
    ['eine andere Hauptnummer', { ok: false, reason: 'api-version-mismatch' }, 'api-version-mismatch'],
    // Die Suche selbst war gültig; `invalid-input` gälte der Frage nach der Liste.
    ['eine App, die die Frage nicht kennt', { ok: false, reason: 'invalid-input' }, 'operation-failed'],
    ['eine Antwort ohne Liste', { ok: true, result: { andere: 1 } }, 'operation-failed']
  ])('%s: der Grund, nicht der ganze Katalog', async (_what, reply, reason) => {
    const door: AgentDoorClient = { ask: async () => ({ reply: { apiVersion: AGENT_API_VERSION, ...reply } }) }
    expect(await search(connect(door))).toEqual(refused(reason))
  })
})
