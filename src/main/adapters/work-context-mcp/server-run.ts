/**
 * Der MCP-Prozess „minimap-work-contexts“ (M15, Ticket 69): hat selbst keine Rechte, liest und
 * schreibt keinen Bestand. Beim Start verbindet er sich mit der Pipe des Gateways, löst das Token
 * einmal ein (mit `pid`, `ppid`, `cwd`) und löscht es aus seiner Umgebung; danach reicht er jeden
 * Werkzeugaufruf über diese Verbindung weiter. Nur die stdio-Grenze kennt das MCP-SDK; Identität
 * und Rechte entscheidet der Hauptprozess.
 */
import type { Readable, Writable } from 'node:stream'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import * as v from 'valibot'
import {
  MCP_PIPE_VARIABLE,
  MCP_TOKEN_VARIABLE,
  mcpPipeReplySchema,
  type McpRefusal
} from '../../../shared/work-contexts/mcp-access'
import { asObject } from '../../../shared/util/as-object'
import { pipeClient, redeemingClient, type PipeSend } from '../studio-tool/pipe-client'
import { workContextTools } from './tools'

type Answer = { reply: unknown } | { reason: McpRefusal }

interface ServerIo {
  /** Die Umgebung des Prozesses; das Token wird daraus gelöscht. */
  env: Record<string, string | undefined>
  stdin: Readable
  stdout: Writable
  pid: number
  ppid: number
  cwd: string
}

function gatewayAt(address: string): Promise<PipeSend<Answer> | undefined> {
  return pipeClient<Answer>(
    address,
    (value) => {
      const read = v.safeParse(mcpPipeReplySchema, value)
      if (!read.success || read.output.id === null) return undefined
      const { id, ...answer } = read.output
      return { id, answer }
    },
    { reason: 'gateway-gone' }
  )
}

/** Das Ergebnis für den Agenten: Wert oder Grund, strukturiert und als Text. */
function result(answer: Answer) {
  const reply = 'reply' in answer ? answer.reply : answer
  const data = asObject(reply)
  const error = !('value' in data)
  return {
    isError: error,
    structuredContent: data,
    content: [{ type: 'text' as const, text: JSON.stringify(error ? data : data['value']) }]
  }
}

/** Bedient MCP über `stdin` und `stdout`, bis die Eingabe endet. */
export async function runWorkContextServer(io: ServerIo): Promise<void> {
  const { send, call } = await redeemingClient<Answer>(
    io,
    { pipe: MCP_PIPE_VARIABLE, token: MCP_TOKEN_VARIABLE },
    gatewayAt,
    { noToken: { reason: 'no-token' }, unreachable: { reason: 'gateway-unreachable' } }
  )
  const server = new Server({ name: 'minimap-work-contexts', version: '1.0.0' }, { capabilities: { tools: {} } })
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: workContextTools }))
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) =>
    result(await call(params.name, params.arguments ?? {}))
  )
  const closed = new Promise<void>((resolve) => {
    server.onclose = resolve
  })
  await server.connect(new StdioServerTransport(io.stdin, io.stdout))
  const end = () => void server.close()
  io.stdin.once('end', end)
  if (io.stdin.readableEnded) end()
  await closed
  io.stdin.off('end', end)
  // Endet der Prozess, endet die Verbindung und mit ihr die Bindung.
  send?.close()
}
