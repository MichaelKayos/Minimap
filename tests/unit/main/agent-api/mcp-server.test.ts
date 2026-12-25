/**
 * Der Server `minimap` am echten HTTP-Host mit dem Client des MCP-SDK (agenten-zugriff/14): Der Client prüft
 * `structuredContent` gegen das `outputSchema`, auch bei `isError`; Wert, Grund und Obergrenze müssen also beide
 * Formen der Hülle treffen. Dazu dieselben Werkzeuge über stdio (im Speicher verbunden).
 */
import { afterEach, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { agentApiStdioServer } from '@src/main/adapters/agent-api-stdio/serve'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import { callerScope, createAgentApiGate, minimapMcpServer, type CallerOf } from '@src/main/agent-api'
import type { McpListening } from '@src/main/ports/mcp-endpoint'
import type { AccessVerdict } from '@src/shared/agent-api/access'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import { MCP_REPLY_MAX_BYTES } from '@src/shared/mcp/tool-content'
import { codex, EXAMPLE_OPERATIONS, U } from '@tests/support/agent-api-example'
import { deferred } from '@tests/support/deferred'

const opened: McpListening[] = []
const clients: Client[] = []
afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()))
  await Promise.all(opened.splice(0).map((listening) => listening.close()))
})

let verdict: AccessVerdict = { ok: true, level: 'see' }
const gate = createAgentApiGate({
  operations: EXAMPLE_OPERATIONS,
  handlers: {
    'demo.echo': {
      scope: callerScope,
      run: async ({ input }) => ({ ok: true, value: { said: input.text.repeat(input.times ?? 1) } })
    },
    'demo.peek': {
      scope: async () => ({ environment: U, pageIncluded: true }),
      run: async () => ({ ok: true, value: { width: 2 }, text: 'zwei' })
    }
  },
  access: { check: () => verdict }
})

async function connected(
  callerOf: CallerOf = () => codex,
  at: Parameters<typeof minimapMcpServer>[0]['gate'] = gate
): Promise<Client> {
  const server = minimapMcpServer({ gate: at, callerOf })
  const bound = await nodeMcpHttpHost().listen(0, { admit: () => ({ server: 'minimap', handler: server }) })
  if ('reason' in bound) throw new Error(`Binden scheiterte: ${bound.reason}`)
  opened.push(bound)
  const client = new Client({ name: 'test', version: '1.0.0' })
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${bound.port}/mcp/minimap`), {
      requestInit: { headers: { authorization: 'Bearer t' } }
    })
  )
  clients.push(client)
  return client
}

const refused = (reason: string, detail?: object) => ({
  isError: true,
  structuredContent: { apiVersion: AGENT_API_VERSION, ok: false, reason, ...(detail && { detail }) },
  content: [{ type: 'text', text: `refused: ${reason}${detail ? ` ${JSON.stringify(detail)}` : ''}` }]
})

describe('Server minimap über HTTP (agenten-zugriff/14)', () => {
  it('nennt die Werkzeuge des Katalogs mit Schemas und Annotationen, Name und Fassung', async () => {
    const client = await connected()
    expect(client.getServerVersion()).toMatchObject({ name: 'minimap', version: AGENT_API_VERSION })
    const { tools } = await client.listTools()
    expect(tools.map((tool) => tool.name)).toEqual(['demo_echo', 'demo_peek'])
    expect(tools[0]).toMatchObject({
      inputSchema: { type: 'object', required: ['text'] },
      outputSchema: { type: 'object' },
      annotations: { readOnlyHint: true, openWorldHint: false }
    })
  })

  it('Wert in structuredContent mit Fassung, daneben die Textfassung', async () => {
    verdict = { ok: true, level: 'see' }
    const client = await connected()
    expect(await client.callTool({ name: 'demo_echo', arguments: { text: 'hallo' } })).toEqual({
      isError: false,
      structuredContent: { apiVersion: AGENT_API_VERSION, ok: true, result: { said: 'hallo' } },
      content: [{ type: 'text', text: '{"said":"hallo"}' }]
    })
    expect(await client.callTool({ name: 'demo_peek', arguments: {} })).toMatchObject({
      content: [{ type: 'text', text: 'zwei' }]
    })
  })

  it('Gründe als isError mit Fassung; der Client nimmt sie gegen das outputSchema an', async () => {
    verdict = { reason: 'access-pending', askable: false }
    const client = await connected()
    expect(await client.callTool({ name: 'demo_peek', arguments: {} })).toEqual(refused('access-pending'))
    expect(await client.callTool({ name: 'demo_echo', arguments: { text: 1 } })).toEqual(
      refused('invalid-input', { path: '/text', rule: 'wrong_type' })
    )
    expect(await client.callTool({ name: 'demo.echo', arguments: {} })).toEqual(refused('unknown-operation'))
  })

  it('bricht der Client den Aufruf ab, bricht das Signal am Tor ab (agenten-zugriff/30)', async () => {
    const began = deferred<AbortSignal | undefined>()
    const client = await connected(undefined, {
      ...gate,
      answer: ({ signal }) => {
        began.resolve(signal)
        return new Promise(() => {})
      }
    })
    const leaving = new AbortController()
    const call = client.callTool({ name: 'demo_echo', arguments: { text: 'x' } }, undefined, { signal: leaving.signal })
    const signal = await began.promise
    expect(signal?.aborted).toBe(false)
    leaving.abort()
    await expect(call).rejects.toThrow()
    await expect.poll(() => signal?.aborted).toBe(true)
  })

  it('ohne erkannten Aufrufer antwortet jeder Aufruf no-caller', async () => {
    verdict = { ok: true, level: 'see' }
    const client = await connected(() => ({ reason: 'no-caller' }))
    expect(await client.callTool({ name: 'demo_echo', arguments: { text: 'x' } })).toEqual(refused('no-caller'))
  })

  it('über der Obergrenze reply-too-large mit Fassung, nicht die nackte Antwort des Hosts', async () => {
    verdict = { ok: true, level: 'see' }
    const client = await connected()
    const big = { text: 'x', times: MCP_REPLY_MAX_BYTES }
    expect(await client.callTool({ name: 'demo_echo', arguments: big })).toEqual(refused('reply-too-large'))
  })
})

describe('Server minimap über stdio (agenten-zugriff/14)', () => {
  it('dieselben Werkzeuge und Antworten; die Kennung geht an answer', async () => {
    const asked: string[] = []
    const server = agentApiStdioServer({
      operations: EXAMPLE_OPERATIONS,
      // Ohne Antwort der App gilt der ganze Katalog.
      list: { ask: async () => undefined, ended: AbortSignal.abort() },
      answer: async (operation, input) => {
        asked.push(operation)
        return gate.answer({ operation, caller: codex, input })
      }
    })
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
    await server.connect(serverSide)
    const client = new Client({ name: 'test', version: '1.0.0' })
    await client.connect(clientSide)
    clients.push(client)
    verdict = { ok: true, level: 'see' }
    expect((await client.listTools()).tools.map((tool) => tool.name)).toEqual(['demo_echo', 'demo_peek'])
    expect(await client.callTool({ name: 'demo_echo', arguments: { text: 'a' } })).toMatchObject({
      structuredContent: { apiVersion: AGENT_API_VERSION, ok: true, result: { said: 'a' } }
    })
    expect(await client.callTool({ name: 'gibt_es_nicht', arguments: {} })).toEqual(refused('unknown-operation'))
    const big = { text: 'x', times: MCP_REPLY_MAX_BYTES }
    expect(await client.callTool({ name: 'demo_echo', arguments: big })).toEqual(refused('reply-too-large'))
    expect(asked).toEqual(['demo.echo', '', 'demo.echo'])
  })
})
