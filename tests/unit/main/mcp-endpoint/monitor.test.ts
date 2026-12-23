/**
 * Überwachung des MCP-Endpunkts (mcp-server/06, Spec Q4, Q5): verbundene Clients aus `clientInfo`, je Server ein
 * Ringpuffer der letzten 200 Aufrufe ohne Argumente und Inhalte, gebündelte Meldungen, „Verbindungen trennen“ und
 * ein gestoppter Endpunkt. Gegen den Ersatz des HTTP-Hosts; die Clients meldet er über die Handler des Kerns.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMcpEndpoint } from '@src/main/mcp-endpoint'
import type { McpClient, McpToolServer } from '@src/main/ports/mcp-endpoint'
import { MCP_CALL_LOG_SIZE } from '@src/shared/mcp/monitor'
import { fakeMcpHttpHost, memoryTokenFile } from '../../../fakes/mcp-endpoint'

const VALID = 'mm_' + 'Q'.repeat(43)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-18T10:00:00Z'))
})
afterEach(() => vi.useRealTimers())

/** Eine Antwort mit Bild (agenten-zugriff/06): Die Überwachung gibt sie unverändert weiter. */
const picture = {
  isError: false,
  structured: { width: 1 },
  text: 'Bild',
  images: [{ mimeType: 'image/png' as const, data: 'iVBORw0KGgo=' }]
}

/** Ein Server, dessen Werkzeug je nach Name gelingt, mit Grund scheitert oder wirft. */
const server: McpToolServer = {
  name: 'minimap-test',
  version: '1.0.0',
  tools: () => [
    { name: 'list_threads', description: 'Listet.', inputSchema: {} },
    { name: 'send_message', description: 'Sendet.', inputSchema: {} }
  ],
  async call({ tool }) {
    await new Promise((resolve) => setTimeout(resolve, 5))
    if (tool === 'wirft') throw new Error('kaputt')
    if (tool === 'bild') return picture
    if (tool === 'ordner') return { isError: true, structured: { reason: 'folder-not-open' }, text: 'nein' }
    if (tool === 'fremd') return { isError: true, structured: { reason: 'etwas-anderes' }, text: 'nein' }
    return { isError: false, structured: { geheim: 'Inhalt' }, text: 'Inhalt' }
  }
}

async function setup() {
  const http = fakeMcpHttpHost()
  const endpoint = createMcpEndpoint({
    http,
    tokenFile: memoryTokenFile(VALID),
    log: { info: vi.fn(), error: vi.fn() },
    port: () => 47615,
    autoStart: () => false
  })
  endpoint.mount('inbox', server)
  await endpoint.start()
  const handlers = http.handlers()!
  const admitted = handlers.admit({
    method: 'POST',
    path: '/mcp/inbox',
    host: '127.0.0.1:47615',
    origin: undefined,
    authorization: `Bearer ${VALID}`
  })
  if ('reason' in admitted) throw new Error(admitted.reason)
  const handler = admitted.handler
  const call = (client: McpClient, tool: string, args: Record<string, unknown> = {}) => {
    const reply = handler.call({ tool, arguments: args, client, folder: '/work/projekt' })
    void vi.advanceTimersByTimeAsync(5)
    return reply
  }
  return { http, endpoint, handlers, handler, call }
}

const claude: McpClient = { session: 's-1', server: 'inbox', name: 'claude-code', version: '2.1.0' }
const anonymous: McpClient = { session: 's-2', server: 'inbox', name: undefined, version: undefined }

describe('Verbundene Clients', () => {
  it('führt Name und Version aus clientInfo, Server, seit wann und die Zahl der Aufrufe; ohne clientInfo unbekannt', async () => {
    const { endpoint, handlers, call } = await setup()
    handlers.sessionOpened?.(claude)
    vi.advanceTimersByTime(1000)
    handlers.sessionOpened?.(anonymous)
    await call(claude, 'list_threads')
    await call(claude, 'send_message')
    const { clients } = endpoint.monitor()
    expect(clients).toEqual([
      {
        id: expect.any(Number),
        server: 'inbox',
        name: 'claude-code',
        version: '2.1.0',
        since: Date.parse('2026-12-18T10:00:00Z'),
        calls: 2
      },
      {
        id: expect.any(Number),
        server: 'inbox',
        name: null,
        version: null,
        since: Date.parse('2026-12-18T10:00:01Z'),
        calls: 0
      }
    ])
    expect(clients[0]!.id).not.toBe(clients[1]!.id)
  })

  it('ein getrennter Client fällt aus der Liste', async () => {
    const { endpoint, handlers } = await setup()
    handlers.sessionOpened?.(claude)
    handlers.sessionClosed?.(claude)
    expect(endpoint.monitor().clients).toEqual([])
  })
})

describe('Protokoll der Aufrufe', () => {
  it('hält je Server die letzten 200 Aufrufe, das älteste fällt zuerst weg, die Zahl zählt alle', async () => {
    const { endpoint, call } = await setup()
    for (let index = 0; index <= MCP_CALL_LOG_SIZE; index += 1) await call(claude, `t${index}`)
    const inbox = endpoint.monitor().servers.inbox
    expect(MCP_CALL_LOG_SIZE).toBe(200)
    expect(inbox.calls).toHaveLength(200)
    expect(inbox.callCount).toBe(201)
    // Neueste zuerst; t0 ist herausgefallen.
    expect(inbox.calls[0]!.tool).toBe('t200')
    expect(inbox.calls.at(-1)!.tool).toBe('t1')
  })

  it('gibt eine Antwort mit Bildern unverändert weiter', async () => {
    const { call } = await setup()
    expect(await call(claude, 'bild')).toBe(picture)
  })

  it('ein Eintrag hat nur Werkzeug, Zeit, Dauer und ok oder Grund, keine Argumente und keine Inhalte', async () => {
    const { endpoint, call } = await setup()
    await call(claude, 'send_message', { text: 'streng geheim' })
    const [entry] = endpoint.monitor().servers.inbox.calls
    expect(entry).toEqual({
      tool: 'send_message',
      at: Date.parse('2026-12-18T10:00:00Z'),
      durationMs: 5,
      outcome: 'ok'
    })
    expect(Object.keys(entry!).sort()).toEqual(['at', 'durationMs', 'outcome', 'tool'])
    expect(JSON.stringify(endpoint.monitor())).not.toMatch(/geheim|Inhalt|projekt/)
  })

  it('Grund aus der geschlossenen Menge; ein fremder Grund wird tool-failed, ein Wurf call-failed', async () => {
    const { endpoint, call } = await setup()
    await call(claude, 'ordner')
    await call(claude, 'fremd')
    await expect(call(claude, 'wirft')).rejects.toThrow('kaputt')
    expect(endpoint.monitor().servers.inbox.calls.map((entry) => entry.outcome)).toEqual([
      'call-failed',
      'tool-failed',
      'folder-not-open'
    ])
  })

  it('kürzt überlange Namen von Werkzeug und Client', async () => {
    const { endpoint, handlers, call } = await setup()
    handlers.sessionOpened?.({ ...claude, name: 'n'.repeat(5000) })
    await call(claude, 'w'.repeat(5000))
    const snapshot = endpoint.monitor()
    expect(snapshot.clients[0]!.name!.length).toBeLessThanOrEqual(100)
    expect(snapshot.servers.inbox.calls[0]!.tool.length).toBeLessThanOrEqual(100)
  })

  it('zeigt je Server, ob er eingehängt ist, und seine Werkzeuge', async () => {
    const { endpoint } = await setup()
    const { servers } = endpoint.monitor()
    expect(servers.inbox).toMatchObject({ mounted: true, tools: ['list_threads', 'send_message'] })
    expect(servers.extensions).toEqual({ mounted: false, tools: [], callCount: 0, calls: [] })
  })
})

describe('Aushängen', () => {
  it('meldet sich, und das Bild zeigt den Server nicht mehr eingehängt', async () => {
    const http = fakeMcpHttpHost()
    const endpoint = createMcpEndpoint({
      http,
      tokenFile: memoryTokenFile(VALID),
      log: { info: vi.fn(), error: vi.fn() },
      port: () => 47615,
      autoStart: () => false
    })
    const mounted = endpoint.mount('inbox', server)
    await vi.advanceTimersByTimeAsync(1000)
    const changes = vi.fn()
    endpoint.onMonitorChange(changes)
    mounted.dispose()
    await vi.advanceTimersByTimeAsync(1000)
    expect(changes).toHaveBeenCalledTimes(1)
    expect(endpoint.monitor().servers.inbox.mounted).toBe(false)
  })
})

describe('Gebündelte Meldungen', () => {
  it('100 Aufrufe in kurzer Zeit ergeben eine Meldung', async () => {
    const { endpoint, handler } = await setup()
    const changes = vi.fn()
    endpoint.onMonitorChange(changes)
    const replies = Array.from({ length: 100 }, (_, index) =>
      handler.call({ tool: `t${index}`, arguments: {}, client: claude, folder: undefined })
    )
    await vi.advanceTimersByTimeAsync(5)
    await Promise.all(replies)
    expect(endpoint.monitor().servers.inbox.callCount).toBe(100)
    expect(changes).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    expect(changes).toHaveBeenCalledTimes(1)
  })

  it('nach einer Meldung kommt die nächste Änderung wieder an', async () => {
    const { endpoint, handlers } = await setup()
    const changes = vi.fn()
    endpoint.onMonitorChange(changes)
    handlers.sessionOpened?.(claude)
    await vi.advanceTimersByTimeAsync(1000)
    handlers.sessionClosed?.(claude)
    await vi.advanceTimersByTimeAsync(1000)
    expect(changes).toHaveBeenCalledTimes(2)
  })
})

describe('Verbindungen trennen', () => {
  it('trennt die Verbindungen eines Servers und leert seine Clients', async () => {
    const { endpoint, http, handlers } = await setup()
    handlers.sessionOpened?.(claude)
    handlers.sessionOpened?.({ ...anonymous, server: 'extensions' })
    await endpoint.disconnect('inbox')
    expect(http.disconnects).toEqual(['inbox'])
    expect(endpoint.monitor().clients.map((client) => client.server)).toEqual(['extensions'])
  })

  it('ohne Server trennt alle; der Endpunkt bleibt gebunden und lässt neue Clients mit gültigem Token zu', async () => {
    const { endpoint, http, handlers } = await setup()
    handlers.sessionOpened?.(claude)
    await endpoint.disconnect()
    expect(http.disconnects).toEqual(['all'])
    expect(endpoint.monitor().clients).toEqual([])
    expect(endpoint.state()).toEqual({ state: 'running', port: 47615 })
    handlers.sessionOpened?.(claude)
    expect(endpoint.monitor().clients).toHaveLength(1)
  })

  it('vergisst nur die getrennten Clients, nicht einen, der sich währenddessen neu anmeldet', async () => {
    const { endpoint, handlers } = await setup()
    handlers.sessionOpened?.(claude)
    const ending = endpoint.disconnect('inbox')
    const fresh = { ...claude, session: 'neu', name: 'Neu' }
    handlers.sessionOpened?.(fresh)
    await ending
    expect(endpoint.monitor().clients.map((client) => client.name)).toEqual(['Neu'])
  })

  it('ohne gebundenen Endpunkt ist Trennen folgenlos', async () => {
    const { endpoint, http } = await setup()
    await endpoint.stop()
    await endpoint.disconnect()
    expect(http.disconnects).toEqual([])
  })
})

describe('Gestoppter Endpunkt', () => {
  it('leert die Clients; das Protokoll bleibt lesbar', async () => {
    const { endpoint, handlers, call } = await setup()
    handlers.sessionOpened?.(claude)
    await call(claude, 'list_threads')
    await endpoint.stop()
    const snapshot = endpoint.monitor()
    expect(snapshot.clients).toEqual([])
    expect(snapshot.servers.inbox.calls.map((entry) => entry.tool)).toEqual(['list_threads'])
    expect(snapshot.servers.inbox.callCount).toBe(1)
  })
})
