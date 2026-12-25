/**
 * Die vier Zugänge der Agenten-API über einem Tor (studio-ecs/35): Tor, CLI `minimap` und der Server `minimap` über HTTP
 * und stdio, mit offenen MCP-Verbindungen. Jeder antwortet mit der Hülle `{ apiVersion, ok, result | reason }`.
 */
import { PassThrough } from 'node:stream'
import { expect } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { runAgentApiStdio } from '@src/main/adapters/agent-api-stdio/serve'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import {
  callerOfTokens,
  createAgentDoor,
  createCallerOf,
  minimapMcpServer,
  type AgentApiGate
} from '@src/main/agent-api'
import { runMinimapCli } from '@src/main/app/minimap-cli'
import { AGENT_TOKEN_HEADER, CLIENT_TOKEN_HEADER } from '@src/shared/agent-api/caller-tokens'
import { kebabOf } from '@src/shared/agent-api/cli-face'
import { AGENT_API_VERSION, toolNameOf } from '@src/shared/agent-api/define-operation'
import { agentApiReply } from '@src/shared/agent-api/mcp-face'
import { memoryAgentDoor } from '@tests/fakes/agent-door'

export type Input = Record<string, unknown>
type Known = Parameters<typeof callerOfTokens>[0]
type Tokens = Parameters<typeof callerOfTokens>[1]

/** Eine Eingabe als Flags der CLI. */
export const flagsOf = (input: Input): string[] =>
  Object.entries(input).map(([key, value]) => {
    return `--${kebabOf(key)}=${typeof value === 'string' ? value : JSON.stringify(value)}`
  })

/** Ein Tor mit Tür und Endpunkt. `folder`: aus welchem Ordner jeder Zugang ruft; `ending` räumt danach auf. */
export async function facesOver(gate: AgentApiGate, known: Known, folder: string, ending: (() => unknown)[]) {
  const door = memoryAgentDoor()
  await door.host.open(createAgentDoor({ gate, callerOf: (tokens) => callerOfTokens(known, tokens, 'cli') }))
  const server = minimapMcpServer({ gate, callerOf: createCallerOf(known) })
  const bound = await nodeMcpHttpHost().listen(0, { admit: () => ({ server: 'minimap', handler: server }) })
  if ('reason' in bound) throw new Error(bound.reason)
  const { port } = bound
  ending.push(() => bound.close())

  const cli = (args: string[], env: Record<string, string>) =>
    runMinimapCli({ argv: args, env, cwd: folder, locale: 'de', door: door.client, writeFile: async () => {} })

  /** Die vier Zugänge eines Aufrufers; die MCP-Verbindungen bleiben über Aufrufe hinweg offen. */
  async function facesOf(tokens: Tokens) {
    const env: Record<string, string> = {
      ...(tokens.agentToken !== undefined && { MINIMAP_AGENT_TOKEN: tokens.agentToken }),
      ...(tokens.clientToken !== undefined && { MINIMAP_CLIENT_TOKEN: tokens.clientToken })
    }
    const http = new Client({ name: 'test', version: '1.0.0' })
    const headers = {
      authorization: 'Bearer t',
      'x-minimap-folder': folder,
      ...(tokens.agentToken !== undefined && { [AGENT_TOKEN_HEADER]: tokens.agentToken }),
      ...(tokens.clientToken !== undefined && { [CLIENT_TOKEN_HEADER]: tokens.clientToken })
    }
    await http.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp/minimap`), {
        requestInit: { headers }
      })
    )
    ending.push(() => http.close())
    const stdio = stdioClient(door.client, env, folder, ending)
    return {
      gate: async (id: string, input: Input) => {
        const caller = callerOfTokens(known, tokens, 'test')
        return agentApiReply(await gate.answer({ operation: id, caller, input, folder })).structured
      },
      cli: async (id: string, input: Input) => {
        const image = gate.operations.some((operation) => operation.id === id && operation.image)
        const args = [...id.split('.'), ...flagsOf(input), ...(image ? ['--out', 'blick.png'] : []), '--json']
        return JSON.parse(String((await cli(args, env)).stdout)) as unknown
      },
      http: async (id: string, input: Input) =>
        (await http.callTool({ name: toolNameOf(id), arguments: input })).structuredContent,
      stdio: (id: string, input: Input) => stdio(toolNameOf(id), input)
    }
  }
  return { cli, facesOf }
}

/** Der Server `minimap` über stdio, wie ihn ein Client startet: Zeilen hinein, Zeilen heraus. */
function stdioClient(
  door: ReturnType<typeof memoryAgentDoor>['client'],
  env: Record<string, string>,
  cwd: string,
  ending: (() => unknown)[]
) {
  const stdin = new PassThrough()
  const waiting = new Map<number, (result: { structuredContent: unknown }) => void>()
  const write = (text: string) => {
    for (const line of text.split('\n').filter(Boolean)) {
      const { id, result } = JSON.parse(line) as { id: number; result: { structuredContent: unknown } }
      waiting.get(id)?.(result)
    }
  }
  const done = runAgentApiStdio({ env, cwd, stdin, write, door })
  ending.push(() => (stdin.end(), done))
  let last = 0
  return async (name: string, input: Input) => {
    last += 1
    const id = last
    const answered = new Promise<{ structuredContent: unknown }>((resolve) => waiting.set(id, resolve))
    const call = { jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: input } }
    stdin.write(`${JSON.stringify(call)}\n`)
    return (await answered).structuredContent
  }
}

type Faces = Awaited<ReturnType<Awaited<ReturnType<typeof facesOver>>['facesOf']>>
export const FACES = ['gate', 'cli', 'http', 'stdio'] as const satisfies readonly (keyof Faces)[]

export const refused = (reason: string) => ({ apiVersion: AGENT_API_VERSION, ok: false, reason })

/** Fragt alle Zugänge nacheinander und verlangt von jedem denselben Grund. */
export async function allRefuse(faces: Faces, id: string, input: Input, reason: string) {
  for (const face of FACES) expect(await faces[face](id, input), `${face} ${id}`).toEqual(refused(reason))
}
