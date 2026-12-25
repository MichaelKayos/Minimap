/** Vom MCP-Client über den echten HTTP-Host bis zum Vorschlag in der Liste des Fensters (workflows/78). */
import { afterEach, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import { minimapMcpServer } from '@src/main/agent-api'
import { codex, proposalHarness } from './harness'

const closing: { close(): Promise<void> }[] = []
afterEach(async () => {
  for (const one of closing.splice(0).reverse()) await one.close()
})

it('schlägt mit einem Aufruf vor; das Fenster hat ihn in der Liste, eingeschaltet ist nichts', async () => {
  const all = proposalHarness()
  const server = minimapMcpServer({ gate: all.gate, callerOf: () => codex })
  const bound = await nodeMcpHttpHost().listen(0, { admit: () => ({ server: 'minimap', handler: server }) })
  if ('reason' in bound) throw new Error(bound.reason)
  closing.push(bound)
  const client = new Client({ name: 'test', version: '1.0.0' })
  const url = new URL(`http://127.0.0.1:${bound.port}/mcp/minimap`)
  await client.connect(
    new StreamableHTTPClientTransport(url, { requestInit: { headers: { authorization: 'Bearer t' } } })
  )
  closing.push(client)
  const { tools } = await client.listTools()
  expect(tools.map(({ name }) => name).filter((name) => name.startsWith('autopilots_'))).toEqual([
    'autopilots_events',
    'autopilots_list',
    'autopilots_propose',
    'autopilots_withdraw'
  ])
  const events = await client.callTool({ name: 'autopilots_events', arguments: {} })
  expect(events).toMatchObject({ structuredContent: { ok: true } })
  const made = await client.callTool({
    name: 'autopilots_propose',
    arguments: {
      name: 'Abnahme',
      template: 'pruefen',
      parallel: 2,
      trigger: { event: 'ticket.moved', where: { ticket: { prefix: '.scratch/' } } }
    }
  })
  expect(made).toMatchObject({ structuredContent: { ok: true, result: { parallel: 2 } } })
  expect(await all.listed()).toMatchObject([
    { name: 'Abnahme', proposer: 'Codex', parallel: 2, trigger: { where: { ticket: { prefix: '.scratch/' } } } }
  ])
  expect(await client.callTool({ name: 'autopilots_list', arguments: {} })).toMatchObject({
    structuredContent: { ok: true, result: { autopilots: [], proposals: [{ name: 'Abnahme', own: true }] } }
  })
  expect([all.files.contents().size, all.activations()]).toEqual([0, []])
})
