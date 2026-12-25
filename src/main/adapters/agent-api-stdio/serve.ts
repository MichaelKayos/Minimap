/**
 * Der Server `minimap` über stdio (agenten-zugriff/14): dieselben Werkzeuge und Antworten wie am Endpunkt, aus dem
 * Katalog (`shared/agent-api/mcp-face.ts`), mit derselben Obergrenze je Antwort (`agentApiReply`). Was ein Aufruf
 * ergibt, sagt `answer`. Nur diese Grenze kennt das MCP-SDK, wie `inbox-stdio/transport.ts`.
 *
 * Gestartet wird er als Programm der App mit `--minimap-mcp-server=minimap` (agenten-zugriff/11), von `claude` und
 * Codex für die eigenen Sessions (`--mcp-config` bzw. die Konfiguration des App Servers). Er kennt die App nicht:
 * Jeder Aufruf geht als Zeile an die lokale Tür (`runAgentApiStdio`), wie bei der CLI, mit dem Token je Session aus
 * der Umgebung (`MINIMAP_AGENT_TOKEN`) und dem Arbeitsordner. Ohne laufende App antwortet er `app-not-running`.
 */
import { Writable, type Readable } from 'node:stream'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { AGENT_TOKEN_VARIABLE, CLIENT_TOKEN_VARIABLE } from '../../../shared/agent-api/caller-tokens'
import { AGENT_OPERATIONS } from '../../../shared/agent-api/catalog'
import type { OperationCatalog } from '../../../shared/agent-api/define-operation'
import { answerOfDoorReply, doorReplyOfAsked, doorRequest } from '../../../shared/agent-api/door-frames'
import { agentApiReply, agentApiTools, operationOfTool, type AgentApiAnswer } from '../../../shared/agent-api/mcp-face'
import { doorListRequest, instructionsIn, LIST_WAIT_MS, offeredIn } from '../../../shared/agent-api/door-list'
import { AGENT_API_SERVER, AGENT_DOOR_VARIABLE } from '../../../shared/agent-api/server-identity'
import { mcpContent } from '../../../shared/mcp/tool-content'
import type { AgentDoorClient } from '../../ports/agent-api-door'
import { agentDoorClient, defaultDoorFile } from '../agent-api-door/client'
import { platform } from '../platform'
import { toldOperations, type OperationList } from './told-operations'

/** Abbruch durch den Client und die längste Wartezeit der Operation; beides geht an die Tür. */
interface CallOptions {
  signal: AbortSignal
  longestWaitMs?: number | undefined
}

interface AgentApiStdioParts {
  operations: OperationCatalog
  /** Der Aufruf einer Operation des Katalogs; eine unbekannte kommt mit leerer Kennung. */
  answer(operation: string, input: unknown, options: CallOptions): Promise<AgentApiAnswer>
  /** Was der Aufrufer gerade sieht (agenten-zugriff/24). */
  list: OperationList
  /** Die Anweisung des Servers (agenten-zugriff/26); MCP nennt sie nur beim Verbinden. */
  instructions?: string | undefined
}

/** So lange wartet der Start des Servers auf die Anweisung der App. */
const INSTRUCTIONS_WITHIN_MS = 3_000

/** Ein SDK-Server mit den Werkzeugen des Katalogs; ohne Transport, damit Tests ihn im Speicher verbinden. */
export function agentApiStdioServer(parts: AgentApiStdioParts): Server {
  const server = new Server(AGENT_API_SERVER, {
    capabilities: { tools: { listChanged: true } },
    ...(parts.instructions && { instructions: parts.instructions })
  })
  const offered = toldOperations(parts.operations, parts.list, () => server.sendToolListChanged())
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: agentApiTools(await offered()).map((tool) => ({
      ...tool,
      inputSchema: { ...tool.inputSchema, type: 'object' as const },
      outputSchema: { ...tool.outputSchema, type: 'object' as const }
    }))
  }))
  server.setRequestHandler(CallToolRequestSchema, async ({ params }, { signal }) => {
    const operation = operationOfTool(parts.operations, params.name)
    const options = { signal, longestWaitMs: operation?.longestWaitMs }
    const reply = agentApiReply(await parts.answer(operation?.id ?? '', params.arguments ?? {}, options))
    return {
      isError: reply.isError,
      structuredContent: reply.structured,
      content: mcpContent(reply.text, reply.images)
    }
  })
  return server
}

interface AgentApiStdioIo {
  env: Readonly<Record<string, string | undefined>>
  cwd: string
  stdin: Readable
  write(text: string): void
  /** Nur im Test ersetzt: der Katalog und die Tür (sonst aus `MINIMAP_AGENT_DOOR` oder der Datei der App). */
  operations?: OperationCatalog
  door?: AgentDoorClient
}

/** Betreibt den Server an `stdin` und `write`, bis die Eingabe endet; jeder Aufruf fragt die Tür. */
export async function runAgentApiStdio(io: AgentApiStdioIo): Promise<void> {
  const door =
    io.door ?? agentDoorClient({ address: io.env[AGENT_DOOR_VARIABLE], file: defaultDoorFile(platform.id, io.env) })
  // Roh wie bei der CLI: Leer oder unerweitert zählt beim Tor wie kein Token.
  const tokens = { agent: io.env[AGENT_TOKEN_VARIABLE], client: io.env[CLIENT_TOKEN_VARIABLE] }
  const ended = new AbortController()
  const told = await door.ask(doorListRequest(tokens), { signal: AbortSignal.timeout(INSTRUCTIONS_WITHIN_MS) })
  const server = agentApiStdioServer({
    instructions: instructionsIn(doorReplyOfAsked(told)),
    operations: io.operations ?? AGENT_OPERATIONS,
    list: {
      ended: ended.signal,
      async ask(known, signal) {
        const longestWaitMs = known && LIST_WAIT_MS
        return offeredIn(doorReplyOfAsked(await door.ask(doorListRequest(tokens, known), { signal, longestWaitMs })))
      }
    },
    async answer(operation, input, options) {
      const frame = doorRequest({
        operation,
        input,
        tokens,
        folder: io.cwd
      })
      return answerOfDoorReply(doorReplyOfAsked(await door.ask(frame, options)))
    }
  })
  const output = new Writable({
    write(chunk: Buffer | string, _encoding, done) {
      io.write(String(chunk))
      done()
    }
  })
  const closed = new Promise<void>((resolve) => {
    server.onclose = () => {
      ended.abort()
      resolve()
    }
  })
  await server.connect(new StdioServerTransport(io.stdin, output))
  const end = () => void server.close()
  io.stdin.once('end', end).once('close', end)
  if (io.stdin.readableEnded) end()
  await closed
}
