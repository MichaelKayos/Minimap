/**
 * Die Tokens des Aufrufers über HTTP-MCP (agenten-zugriff/15): `X-Minimap-Agent` und `X-Minimap-Client` neben dem
 * Token des Rechners kommen roh im Werkzeugaufruf an. Über alle drei Wege (HTTP-MCP, stdio-MCP und CLI aus der
 * Umgebung) ergibt dasselbe Token denselben Aufrufer, nur der Weg heißt anders.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import {
  callerOfTokens,
  createCallerOf,
  createClientTokens,
  createSessionTokens,
  tokensFromEnvironment
} from '@src/main/agent-api'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import type { McpListening, McpToolCall, McpToolServer } from '@src/main/ports/mcp-endpoint'
import { AGENT_TOKEN_HEADER, CLIENT_TOKEN_HEADER, SESSION_AGENT_ID } from '@src/shared/agent-api/caller-tokens'
import { absolutePath } from '@src/shared/brands'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { sid } from '@tests/fakes/session-id'

const U = absolutePath('/u')
const opened: McpListening[] = []

afterEach(async () => {
  await Promise.all(opened.splice(0).map((listening) => listening.close()))
})

async function setup() {
  const sessions = createSessionTokens()
  const clients = createClientTokens({ file: memoryClientTokenFile(), endAllOf: () => {}, now: () => 0 })
  await clients.load()
  const calls: McpToolCall[] = []
  const server: McpToolServer = {
    name: 'minimap-test',
    version: '1.0.0',
    tools: () => [{ name: 'who', description: 'Wer ruft.', inputSchema: { properties: {} } }],
    call: async (call) => {
      calls.push(call)
      return { isError: false, structured: {}, text: '' }
    }
  }
  const bound = await nodeMcpHttpHost().listen(0, { admit: () => ({ server: 'extensions', handler: server }) })
  if ('reason' in bound) throw new Error(bound.reason)
  opened.push(bound)
  const { port } = bound
  async function callWith(headers: Record<string, string>) {
    const client = new Client({ name: 'test', version: '1.0.0' })
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp/extensions`), {
        requestInit: { headers: { authorization: 'Bearer t', ...headers } }
      })
    )
    await client.callTool({ name: 'who', arguments: {} })
    await client.close()
    return calls.at(-1)
  }
  return { sessions, clients, callWith, callerOf: createCallerOf({ sessions, clients }) }
}

describe('Tokens des Aufrufers über HTTP-MCP', () => {
  it('reicht beide Kopfzeilen roh in den Aufruf, ohne sie: keine', async () => {
    const { callWith } = await setup()
    expect(await callWith({ [AGENT_TOKEN_HEADER]: 'mma_a', [CLIENT_TOKEN_HEADER]: 'mmc_b' })).toMatchObject({
      agentToken: 'mma_a',
      clientToken: 'mmc_b'
    })
    const bare = await callWith({})
    expect([bare?.agentToken, bare?.clientToken]).toEqual([undefined, undefined])
  })

  it('dasselbe Token je Session ergibt über HTTP-MCP, stdio-MCP und CLI denselben Aufrufer', async () => {
    const { sessions, clients, callWith, callerOf } = await setup()
    const { token } = sessions.issue({ agentId: SESSION_AGENT_ID, environment: U, sessionId: sid('s1') })
    const parts = { sessions, clients }
    const env = { MINIMAP_AGENT_TOKEN: token }
    const call = await callWith({ [AGENT_TOKEN_HEADER]: token })
    if (!call) throw new Error('kein Aufruf')
    const expected = { kind: 'minimap-agent', agentId: SESSION_AGENT_ID, sessionId: 's1', environment: U }
    expect(callerOf(call)).toEqual(expected)
    expect(callerOfTokens(parts, tokensFromEnvironment(env), 'mcp-stdio')).toEqual(expected)
    expect(callerOfTokens(parts, tokensFromEnvironment(env), 'cli')).toEqual(expected)
  })

  it('ein Client-Token ergibt über alle Wege denselben Client und dieselbe Umgebung', async () => {
    const { sessions, clients, callWith, callerOf } = await setup()
    const created = await clients.create('Codex', U)
    if ('reason' in created) throw new Error(created.reason)
    const call = await callWith({ [CLIENT_TOKEN_HEADER]: created.token })
    if (!call) throw new Error('kein Aufruf')
    const overHttp = callerOf(call)
    const overCli = callerOfTokens(
      { sessions, clients },
      tokensFromEnvironment({ MINIMAP_CLIENT_TOKEN: created.token }),
      'cli'
    )
    expect(overHttp).toMatchObject({ kind: 'external', client: created.entry.clientId, environment: U })
    expect(overCli).toEqual({ ...overHttp, connection: 'cli' })
  })
})
