/**
 * Der MCP-Prozess über echten stdio-Transport des SDK (Zeilen auf stdin und
 * stdout, wie `claude` ihn startet): Werkzeuge auffindbar und aufrufbar, und
 * endet `claude` die Eingabe, endet der Prozess samt Verbindung zum Gateway.
 */
import { PassThrough } from 'node:stream'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { afterEach, expect, it } from 'vitest'
import {
  INTERACTION_TOOLS,
  INTERACTIONS_PIPE_VARIABLE,
  INTERACTIONS_TOKEN_VARIABLE
} from '@src/shared/interactions/mcp'
import { runInteractionsServer } from '@src/main/adapters/interactions-mcp/server-run'
import { gatewayStub } from './gateway-stub.testutil'

let gateway: Awaited<ReturnType<typeof gatewayStub>>
afterEach(() => gateway.dispose())

it('bedient stdio Zeile für Zeile und endet mit der Eingabe', async () => {
  gateway = await gatewayStub((message) =>
    message.op === 'redeem' ? { value: { bound: true } } : { value: { contract: 1 } }
  )
  const token = 'token-1'
  const stdin = new PassThrough()
  const stdout = new PassThrough()
  const env: Record<string, string | undefined> = {
    [INTERACTIONS_PIPE_VARIABLE]: gateway.address,
    [INTERACTIONS_TOKEN_VARIABLE]: token
  }
  const ended = runInteractionsServer({
    env,
    transport: new StdioServerTransport(stdin, stdout),
    input: stdin,
    pid: 99,
    ppid: 42,
    cwd: '/projekt'
  })
  const replies = new Map<number, (value: { result?: Record<string, unknown> }) => void>()
  let buffer = ''
  stdout.setEncoding('utf8')
  stdout.on('data', (chunk: string) => {
    buffer += chunk
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      const reply = JSON.parse(line) as { id: number; result?: Record<string, unknown> }
      replies.get(reply.id)?.(reply)
    }
  })
  let id = 0
  const ask = (method: string, params: object = {}) => {
    id += 1
    const answer = new Promise<{ result?: Record<string, unknown> }>((done) => replies.set(id, done))
    stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    return answer
  }
  await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } })
  stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`)
  const listed = await ask('tools/list')
  const tools = listed.result?.['tools'] as { name: string }[] | undefined
  expect(tools?.map((tool) => tool.name)).toEqual([...INTERACTION_TOOLS])
  const called = await ask('tools/call', { name: 'get_capabilities', arguments: {} })
  expect(called.result).toMatchObject({ isError: false, structuredContent: { contract: 1 } })
  expect(env[INTERACTIONS_TOKEN_VARIABLE]).toBeUndefined()
  stdin.end()
  await expect(ended).resolves.toBeUndefined()
})
