// Ein kleiner MCP-Server über stdio für die Tests des MCP-Clients (ollama-integration/11). Werkzeuge:
// `echo` (Text zurück), `fail` (isError), `slow` (antwortet nie), `bye` (beendet den Prozess mitten im Aufruf),
// `bad` (Antwort ohne gültigen Inhalt, nur über stdio), `where` (Arbeitsordner und Variable FAKE_MCP). Mit `--crash`
// endet er sofort, mit `--http <port-datei>` hört er über Streamable HTTP auf 127.0.0.1 und schreibt den Port in die
// Datei.
import { writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'

if (process.argv.includes('--crash')) process.exit(3)

const object = { type: 'object', properties: { text: { type: 'string' } } }
const tools = [
  { name: 'echo', description: 'Gibt den Text zurück', inputSchema: object, annotations: { readOnlyHint: true } },
  { name: 'fail', description: 'Meldet einen Fehler', inputSchema: { type: 'object' } },
  { name: 'slow', description: 'Antwortet nie', inputSchema: { type: 'object' } },
  { name: 'bye', description: 'Endet mitten im Aufruf', inputSchema: { type: 'object' } },
  { name: 'bad', description: 'Antwortet ungültig', inputSchema: { type: 'object' } },
  { name: 'where', description: 'Ordner und Variable', inputSchema: { type: 'object' } }
]

const text = (value) => ({ content: [{ type: 'text', text: value }] })

// Am SDK des Servers vorbei, das seine Antwort selbst prüft: eine Antwort, die nicht zum Protokoll passt.
function badReply(requestId) {
  const reply = { jsonrpc: '2.0', id: requestId, result: { content: 'kein Feld' } }
  process.stdout.write(JSON.stringify(reply) + '\n')
  return new Promise(() => undefined)
}

/** Die Antwort je Werkzeug; `bye` beendet den Prozess, `slow` antwortet nie. */
const replies = {
  echo: (params) => text(String(params.arguments?.text ?? '')),
  fail: () => ({ ...text('kaputt'), isError: true }),
  slow: () => new Promise(() => undefined),
  bye: () => process.exit(0),
  bad: (_params, extra) => badReply(extra.requestId),
  where: () => text(`${process.cwd()}|${process.env.FAKE_MCP ?? ''}`)
}

function serverWithTools() {
  const server = new Server({ name: 'fake', version: '1.0.0' }, { capabilities: { tools: {} } })
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools }))
  server.setRequestHandler(CallToolRequestSchema, async ({ params }, extra) => {
    const reply = replies[params.name]
    if (!reply) throw new Error('unbekannt')
    return reply(params, extra)
  })
  return server
}

const http = process.argv.indexOf('--http')
if (http >= 0) {
  const listener = createServer(async (request, response) => {
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined })
    const server = serverWithTools()
    await server.connect(transport)
    await transport.handleRequest(request, response)
    response.on('close', () => void server.close())
  })
  listener.listen(0, '127.0.0.1', () => writeFileSync(process.argv[http + 1], String(listener.address().port)))
} else {
  await serverWithTools().connect(new StdioServerTransport())
}
