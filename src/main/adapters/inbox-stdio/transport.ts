import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { INBOX_SERVER, inboxReply, type InboxToolDescriptor } from './reply'
import type { InboxConnection } from '../../ports/inbox-host'

// Nur die stdio-Grenze kennt das MCP-SDK. Das Protokoll transportiert weder
// Identität noch eine administrative Freigabe als Teil des Werkzeugaufrufs.
export async function serveInbox(connection: InboxConnection, tools: readonly InboxToolDescriptor[]) {
  const server = new Server(INBOX_SERVER, { capabilities: { tools: {} } })
  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: tools.map((tool) => ({
      ...tool,
      inputSchema: { ...tool.inputSchema, type: 'object' as const }
    }))
  }))
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const result = await connection.request({ name: params.name, arguments: params.arguments ?? {} })
    const reply = inboxReply(result)
    return {
      isError: reply.isError,
      structuredContent: reply.structured,
      content: [{ type: 'text' as const, text: reply.text }]
    }
  })
  const closed = new Promise<void>((resolve) => {
    server.onclose = resolve
  })
  await server.connect(new StdioServerTransport())
  const end = () => void server.close()
  process.stdin.once('end', end)
  if (process.stdin.readableEnded) end()
  await closed
  process.stdin.off('end', end)
}
