/**
 * Prüfstand für `minimap-interactions` ohne Modell: ein MCP-Client des SDK an
 * dem echten MCP-Prozess (`runInteractionsServer`, im Test im selben Prozess
 * über `InMemoryTransport`), dieser an der echten Pipe des Adapters, dahinter
 * das Gateway mit einem Controller nach Wahl (Fake oder Buch aus 01).
 */
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { absolutePath } from '@src/shared/brands'
import { INTERACTIONS_PIPE_VARIABLE, INTERACTIONS_TOKEN_VARIABLE } from '@src/shared/interactions/mcp'
import { pathPlatformFor } from '@src/shared/path-containment'
import { interactionsToolHost } from '@src/main/adapters/interactions-mcp/host'
import { runInteractionsServer } from '@src/main/adapters/interactions-mcp/server-run'
import { createInteractionGateway, type InteractionGrant } from '@src/main/interaction-mcp'
import type { InteractionController } from '@src/main/ports/interaction-controller'
import type { StudioPipeListener } from '@src/main/ports/studio-tool'
import { sid } from '../../../fakes/session-id'

export const sessionA = sid('11111111-1111-4111-8111-111111111111')
export const sessionB = sid('22222222-2222-4222-8222-222222222222')

/** Ein Werkzeugergebnis, wie es der Agent sieht. */
interface ToolReply {
  isError: boolean
  structured: Record<string, unknown>
  text: string
}

interface Agent {
  client: Client
  grant: InteractionGrant
  call(name: string, args?: Record<string, unknown>, signal?: AbortSignal): Promise<ToolReply>
  close(): Promise<void>
}

export async function startHarness(controller: InteractionController) {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-interactions-'))
  const root = absolutePath(join(folder, 'projekt'))
  mkdirSync(root)
  let tokens = 0
  const gateway = createInteractionGateway({
    now: () => 1_000,
    token: () => `token-${++tokens}`,
    platform: pathPlatformFor(process.platform),
    canonical: (path) => realpath(path).catch(() => undefined),
    controller
  })
  const host = interactionsToolHost({
    folder: absolutePath(join(folder, 'configs')),
    packaged: false,
    system: process.platform,
    execPath: process.execPath,
    entry: 'index.js'
  })
  const listening = await host.listen(() => gateway.connect())
  if ('reason' in listening) throw new Error('Pipe geht nicht auf')
  const listener: StudioPipeListener = listening
  const agents: Agent[] = []

  /** Ein MCP-Prozess mit diesem Token in diesem Ordner, verbunden mit einem SDK-Client. */
  async function agentWith(token: string | undefined, grant: InteractionGrant, cwd: string = root): Promise<Agent> {
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
    const env: Record<string, string | undefined> = {
      [INTERACTIONS_PIPE_VARIABLE]: listener.address,
      [INTERACTIONS_TOKEN_VARIABLE]: token
    }
    const ended = runInteractionsServer({ env, transport: serverSide, pid: 99, ppid: 42, cwd })
    const client = new Client({ name: 'test', version: '1.0.0' })
    await client.connect(clientSide)
    const agent: Agent = {
      client,
      grant,
      async call(name, args = {}, signal) {
        const result = await client.callTool({ name, arguments: args }, undefined, signal ? { signal } : {})
        const content = result.content as { type: string; text: string }[]
        return {
          isError: result.isError === true,
          structured: result.structuredContent as Record<string, unknown>,
          text: content[0]!.text
        }
      },
      async close() {
        await client.close()
        await ended
      }
    }
    agents.push(agent)
    return agent
  }

  /** Ein neuer Lauf: Grant für Session, Lauf und Principal, Token eingelöst vom MCP-Prozess. */
  async function agent(
    sessionId = sessionA,
    runId = 'run-1',
    cwd: string = root,
    principal = 'claude'
  ): Promise<Agent> {
    const { token, grant } = gateway.issue({ environmentId: root, root, principal, sessionId, runId })
    return agentWith(token, grant, cwd)
  }

  async function dispose() {
    for (const each of agents.splice(0)) await each.close().catch(() => undefined)
    listener.dispose()
    rmSync(folder, { recursive: true, force: true })
  }

  return { gateway, root, address: listener.address, agent, agentWith, dispose }
}

export type Harness = Awaited<ReturnType<typeof startHarness>>

/** Eine Auswahlfrage nach vertrag.md mit zwei Optionen. */
export const choice = (requestKey: string, extra: Record<string, unknown> = {}) => ({
  requestKey,
  content: {
    type: 'choice',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  },
  ...extra
})

/** Wartet, bis `ready()` gilt; für Zustände, die über Pipe und Prozessgrenze laufen. */
export async function until(ready: () => boolean, ms = 2_000): Promise<void> {
  const end = Date.now() + ms
  while (!ready()) {
    if (Date.now() > end) throw new Error('Zustand nicht erreicht')
    await new Promise((done) => setTimeout(done, 5))
  }
}
