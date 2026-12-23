/**
 * Der MCP-Prozess `minimap-interactions` für sich (`server-run.ts`): an der echten
 * Pipe des Adapters, aber mit einem Ersatz für das Gateway. Er löst das Token
 * einmal ein, löscht es aus seiner Umgebung, reicht Aufrufe weiter und gibt
 * Abweisungen als Werkzeugfehler mit Grund zurück.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { afterEach, describe, expect, it } from 'vitest'
import { runInteractionsServer, SERVER_INSTRUCTIONS } from '@src/main/adapters/interactions-mcp/server-run'
import { INTERACTIONS_PIPE_VARIABLE, INTERACTIONS_TOKEN_VARIABLE } from '@src/shared/interactions/mcp'
import { gatewayStub, type PipeMessage } from './gateway-stub.testutil'

const cleanup: (() => void)[] = []

afterEach(() => {
  for (const done of cleanup.splice(0)) done()
})

/** Eine Pipe mit einem Gateway-Ersatz, der jede Nachricht mit `answer` beantwortet. */
async function gatewayAnswering(answer: (message: PipeMessage) => object) {
  const stub = await gatewayStub(answer)
  cleanup.push(() => stub.dispose())
  return stub
}

async function agent(env: Record<string, string | undefined>) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  const ended = runInteractionsServer({ env, transport: serverSide, pid: 7, ppid: 3, cwd: '/projekt' })
  const client = new Client({ name: 'test', version: '1.0.0' })
  await client.connect(clientSide)
  cleanup.push(() => void client.close())
  return { client, ended }
}

describe('MCP-Prozess minimap-interactions', () => {
  it('löst das Token einmal ein, löscht es aus der Umgebung und reicht Aufrufe weiter', async () => {
    const gateway = await gatewayAnswering((message) =>
      message.op === 'redeem' ? { value: { bound: true } } : { value: { tool: message['tool'] } }
    )
    const env: Record<string, string | undefined> = {
      [INTERACTIONS_PIPE_VARIABLE]: gateway.address,
      [INTERACTIONS_TOKEN_VARIABLE]: 'geheim'
    }
    const { client, ended } = await agent(env)
    expect(env[INTERACTIONS_TOKEN_VARIABLE]).toBeUndefined()
    expect(client.getInstructions()).toBe(SERVER_INSTRUCTIONS)
    const result = await client.callTool({ name: 'get_state', arguments: { interactionId: 'i1' } })
    expect(result).toMatchObject({ isError: false, structuredContent: { tool: 'get_state' } })
    expect(gateway.received.map(({ op }) => op)).toEqual(['redeem', 'call'])
    expect(gateway.received[0]).toMatchObject({ token: 'geheim', pid: 7, ppid: 3, cwd: '/projekt' })
    await client.close()
    await ended
  })

  it('ein verbrauchter Zugang: jeder Aufruf ist ein Werkzeugfehler mit dem Grund des Gateways', async () => {
    const gateway = await gatewayAnswering(() => ({ reason: 'unavailable' }))
    const { client } = await agent({
      [INTERACTIONS_PIPE_VARIABLE]: gateway.address,
      [INTERACTIONS_TOKEN_VARIABLE]: 'alt'
    })
    const result = await client.callTool({ name: 'get_capabilities', arguments: {} })
    expect(result).toMatchObject({ isError: true, structuredContent: { reason: 'unavailable' } })
    expect(gateway.received.map(({ op }) => op)).toEqual(['redeem'])
  })

  it('ohne Token unauthorized, ohne Pipe unavailable', async () => {
    const withoutToken = await agent({})
    expect(await withoutToken.client.callTool({ name: 'get_capabilities', arguments: {} })).toMatchObject({
      isError: true,
      structuredContent: { reason: 'unauthorized' }
    })
    const withoutPipe = await agent({ [INTERACTIONS_TOKEN_VARIABLE]: 'x' })
    expect(await withoutPipe.client.callTool({ name: 'get_capabilities', arguments: {} })).toMatchObject({
      isError: true,
      structuredContent: { reason: 'unavailable' }
    })
  })
})
