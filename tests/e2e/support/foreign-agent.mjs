// Ein fremder Agent aus Sicht der Journeys (agenten-zugriff/08, 10): ein MCP-Client aus dem Testprozess (SDK) mit dem
// Token des Endpunkts und einem benannten Client-Token (`host.clientTokens`).
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { endpointToken } from './mcp-endpoint.mjs'

/**
 * Ruft ein Werkzeug des Servers `minimap` über HTTP auf.
 * @param {number} port
 * @param {string} clientToken
 * @param {string} name
 * @param {Record<string, unknown>} [input]
 */
export async function foreignCall(port, clientToken, name, input = {}) {
  const client = new Client({ name: 'e2e-codex', version: '1.0.0' })
  const headers = { authorization: `Bearer ${await endpointToken()}`, 'x-minimap-client': clientToken }
  const url = new URL(`http://127.0.0.1:${port}/mcp/minimap`)
  await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers } }))
  try {
    const result = await client.callTool({ name, arguments: input })
    return { isError: result.isError === true, structured: result.structuredContent }
  } finally {
    await client.close()
  }
}
