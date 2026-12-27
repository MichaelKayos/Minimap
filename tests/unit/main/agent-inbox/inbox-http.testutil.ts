import { jsonInbox } from '@src/main/adapters/app-data/inbox-profile'
/**
 * Aufbau für die Inbox über HTTP (mcp-server/05): echte Koordinatoren mit echtem Besitzverfahren und echter Pipe,
 * der echte MCP-Endpunkt auf 127.0.0.1 mit Token und der Client des MCP-SDK über Streamable HTTP. Der stdio-Weg ist
 * derselbe Aufbau wie im Programm `minimap-inbox` (`src/main/app/inbox-stdio.ts`): ein Koordinator mit
 * `desktop: false`, dessen Verbindung Befehle an den Besitzer weiterreicht, ohne den stdio-Rahmen des SDK.
 */
import { createServer } from 'node:net'
import { vi } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { createAppData } from '@src/main/adapters/app-data'
import { inboxHost, newInboxIdentity } from '@src/main/adapters/app-data/inbox-host'
import { inboxHttpServer } from '@src/main/adapters/inbox-stdio/http-server'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import {
  createInboxAccess,
  createInboxClaims,
  createInboxCoordinator,
  createInboxMcp,
  createInboxThreadWriter,
  inboxMcpTools
} from '@src/main/agent-inbox'
import { createMcpEndpoint } from '@src/main/mcp-endpoint'
import type { GitFiles } from '@src/main/ports/git-files'
import type { InboxIdentity, InboxFile } from '@src/main/ports/inbox-host'
import type { GitInbox } from '@src/main/ports/git'
import type { AbsolutePath } from '@src/shared/brands'
import { pathPlatformFor } from '@src/shared/path-containment'
import { isRecord } from '@src/shared/util/as-object'
import { memoryTokenFile } from '@tests/fakes/mcp-endpoint'

export const TOKEN = 'mm_' + 'Q'.repeat(43)

/** Ohne Git: Die Ordner über dem Testordner spielen keine Rolle. */
const noGit = {
  gitFiles: { kind: async () => undefined, readText: async () => undefined } as GitFiles,
  listWorktrees: (async () => ({ reason: 'missing' })) as GitInbox['listWorktrees']
}

/** Ein Koordinator mit Kern der Inbox wie in der App (`desktop`) oder im stdio-Programm. */
export function inboxStack(
  file: InboxFile,
  desktop: boolean,
  git: { gitFiles: GitFiles; listWorktrees: GitInbox['listWorktrees'] } = noGit
) {
  const coordinator = createInboxCoordinator({
    host: inboxHost(file),
    desktop,
    files,
    ...git,
    writer: createInboxThreadWriter(files)
  })
  const data = jsonInbox(createAppData(file))
  const access = createInboxAccess(data, coordinator)
  const claims = createInboxClaims(coordinator)
  coordinator.onCommand(createInboxMcp({ coordinator, access, claims, files, data, desktop }).handle)
  async function connect(context: AbsolutePath, identity: InboxIdentity = newInboxIdentity()) {
    const link = await coordinator.connect(context, identity)
    if ('reason' in link) throw new Error(link.reason)
    return {
      call: (name: string, args: Record<string, unknown> = {}) => link.value.request({ name, arguments: args }),
      close: () => link.value.close()
    }
  }
  return { coordinator, access, connect }
}
export type InboxStack = ReturnType<typeof inboxStack>

async function freePort(): Promise<number> {
  const probe = createServer()
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve))
  const address = probe.address()
  await new Promise((resolve) => probe.close(resolve))
  if (typeof address !== 'object' || !address) throw new Error('Kein Port')
  return address.port
}

/** Der MCP-Endpunkt mit der Inbox der App unter `/mcp/inbox`; `environments` sind die offenen Umgebungen. */
export async function inboxEndpoint(app: InboxStack, environments: () => AbsolutePath[]) {
  const port = await freePort()
  const endpoint = createMcpEndpoint({
    http: nodeMcpHttpHost(),
    tokenFile: memoryTokenFile(TOKEN),
    log: { info: vi.fn(), error: vi.fn() },
    port: () => port,
    autoStart: () => false
  })
  const server = inboxHttpServer({
    tools: inboxMcpTools,
    environments,
    platform: pathPlatformFor(process.platform),
    connect: (context, identity) => app.coordinator.connect(context, identity)
  })
  const mounted = endpoint.mount('inbox', server)
  const state = await endpoint.start()
  if (state.state !== 'running') throw new Error(state.state)
  const clients: Client[] = []
  async function client(folder: string) {
    const sdk = new Client({ name: 'HTTP-Prüfclient', version: '1' })
    const headers = { authorization: `Bearer ${TOKEN}`, 'x-minimap-folder': folder }
    await sdk.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp/inbox`), { requestInit: { headers } })
    )
    clients.push(sdk)
    return {
      sdk,
      async call(name: string, args: Record<string, unknown> = {}) {
        const result = await sdk.callTool({ name, arguments: args })
        return result.structuredContent
      }
    }
  }
  async function close() {
    await Promise.all(clients.splice(0).map((sdk) => sdk.close().catch(() => undefined)))
    mounted.dispose()
    server.dispose()
    await endpoint.shutdown()
  }
  return { endpoint, server, client, close }
}

/** Der Wert einer Antwort; ohne Wert scheitert der Test mit der Antwort. */
export function valueOf(result: unknown): Record<string, unknown> {
  if (!isRecord(result) || !isRecord(result['value'])) throw new Error('Kein Wert: ' + JSON.stringify(result))
  return result['value']
}
