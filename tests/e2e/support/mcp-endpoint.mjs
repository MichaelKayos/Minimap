// Hilfen für die Eigenschaften des MCP-Endpunkts (mcp-server/03, 04): ein freier Port des Systems, ob dort jemand
// annimmt, und der Token aus den Nutzerdaten, wie ihn ein Agent über `MINIMAP_MCP_TOKEN` bekäme.
import { readFile } from 'node:fs/promises'
import { createConnection, createServer } from 'node:net'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { e2eRoot } from './harness.mjs'

/** Ein Port, den das System gerade frei gibt; parallele Teile treffen so nicht auf denselben. */
export function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close(() => resolve(port))
    })
  })
}

/** Ob auf dem Port jemand annimmt: die Grenze, an der ein Client den Endpunkt erreicht. */
export function accepts(port) {
  return new Promise((resolve) => {
    const socket = createConnection({ host: '127.0.0.1', port })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })
}

/** Der Token des Endpunkts aus der Datei in den Nutzerdaten (`userData/mcp-endpoint/token`). */
export async function endpointToken() {
  return (await readFile(join(e2eRoot, 'profile', 'mcp-endpoint', 'token'), 'utf8')).trim()
}

/** Ein Aufruf am Server `minimap` über HTTP, als fremder Agent mit seinem Client-Token (agenten-zugriff/08). */
export async function callAsClient(port, clientToken, name, args = {}) {
  const client = new Client({ name: 'e2e-codex', version: '1.0.0' })
  const headers = { authorization: `Bearer ${await endpointToken()}`, 'x-minimap-client': clientToken }
  const url = new URL(`http://127.0.0.1:${port}/mcp/minimap`)
  await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers } }))
  try {
    const result = await client.callTool({ name, arguments: args })
    return { isError: result.isError === true, structured: result.structuredContent }
  } finally {
    await client.close()
  }
}
