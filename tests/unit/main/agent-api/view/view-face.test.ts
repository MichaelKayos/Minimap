/**
 * `view_show` und `view_windows` am echten HTTP-Host mit dem Client des MCP-SDK (agenten-zugriff/08): Der Client prüft
 * `structuredContent` gegen das `outputSchema` aus dem echten Katalog. Erkannt wird der Aufrufer aus dem Client-Token
 * in der Kopfzeile (Ticket 15), der Zugriff kommt aus dem echten Register.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import {
  agentApiHandlers,
  createAccessRegister,
  createAgentApiGate,
  createCallerOf,
  createClientTokens,
  createSessionTokens,
  minimapMcpServer
} from '@src/main/agent-api'
import type { McpListening } from '@src/main/ports/mcp-endpoint'
import { CLIENT_TOKEN_HEADER } from '@src/shared/agent-api/caller-tokens'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import { absolutePath } from '@src/shared/brands'
import { de } from '@src/shared/i18n/de'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { fakeViewWindows, noShow } from '@tests/fakes/views'
import { noProposals } from '@tests/fakes/autopilot-proposals'
import { fakeWindowCapture } from '@tests/fakes/window-capture'

const U = absolutePath('/u')
const opened: McpListening[] = []
const clients: Client[] = []
afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()))
  await Promise.all(opened.splice(0).map((listening) => listening.close()))
})

async function setup() {
  const windows = fakeViewWindows()
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose: () => {} }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => ({})
  })
  const clientTokens = createClientTokens({
    file: memoryClientTokenFile(),
    endAllOf: (holder) => access.endAllOf(holder),
    now: () => 1_000
  })
  await clientTokens.load()
  const created = await clientTokens.create('Codex', U)
  if ('reason' in created) throw new Error(created.reason)
  const words = { page: de.sidebar.pageContext, status: de.status }
  const gate = createAgentApiGate({
    operations: KERNEL_OPERATIONS,
    handlers: agentApiHandlers({
      ...noShow,
      views: windows.views,
      autopilots: noProposals,
      capture: fakeWindowCapture({ 1: { width: 3262, height: 1958, scale: 2 } }).capture,
      ecsModel: noEcsModel,
      words: () => words
    }),
    access
  })
  const callerOf = createCallerOf({ sessions: createSessionTokens(), clients: clientTokens })
  const server = minimapMcpServer({ gate, callerOf })
  const bound = await nodeMcpHttpHost().listen(0, { admit: () => ({ server: 'minimap', handler: server }) })
  if ('reason' in bound) throw new Error(`Binden scheiterte: ${bound.reason}`)
  opened.push(bound)
  const client = new Client({ name: 'test', version: '1.0.0' })
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${bound.port}/mcp/minimap`), {
      requestInit: { headers: { authorization: 'Bearer t', [CLIENT_TOKEN_HEADER]: created.token } }
    })
  )
  clients.push(client)
  return { ...windows, access, clientTokens, client, clientId: created.entry.clientId }
}

describe('Anwendungsfall 1 über MCP (agenten-zugriff/08)', () => {
  it('nennt view_windows, view_show und view_capture als nur lesend, das Steuern nicht', async () => {
    const { client } = await setup()
    const listed = await client.listTools()
    const tools = listed.tools.filter((tool) => !/^(autopilots|ecs)_/.test(tool.name))
    expect(tools.map((tool) => tool.name)).toEqual([
      'view_windows',
      'view_show',
      'view_capture',
      'open_view',
      'open_file',
      'open_session',
      'open_ticket',
      'go_back',
      'view_highlight'
    ])
    for (const { annotations } of tools.slice(0, 3))
      expect(annotations).toMatchObject({ readOnlyHint: true, openWorldHint: false })
    for (const { annotations } of tools.slice(3)) {
      expect(annotations).toMatchObject({ destructiveHint: false, openWorldHint: false })
      expect(annotations).not.toHaveProperty('readOnlyHint')
    }
  })

  it('fremder Client: erst access-pending, nach der Erteilung die Ansicht, nach dem Widerruf access-revoked', async () => {
    const { client, views, open, access, clientTokens, clientId } = await setup()
    views.changed(open(1, U, { focused: true }), {
      subject: { kind: 'file', entry: 'README.md', line: 2 },
      included: true
    })
    await expect(client.callTool({ name: 'view_show', arguments: {} })).resolves.toMatchObject({
      isError: true,
      structuredContent: { apiVersion: AGENT_API_VERSION, ok: false, reason: 'access-pending' }
    })
    access.grant({ kind: 'client', clientId }, U, 'see')
    await expect(client.callTool({ name: 'view_show', arguments: {} })).resolves.toMatchObject({
      structuredContent: {
        ok: true,
        result: { window: { windowId: 'window-1' }, visibility: 'shown', subject: { kind: 'file', entry: 'README.md' } }
      },
      content: [{ type: 'text', text: 'Was ich gerade sehe:\nDatei · README.md\nZeile 2' }]
    })
    await expect(client.callTool({ name: 'view_windows', arguments: {} })).resolves.toMatchObject({
      structuredContent: { ok: true, result: { windows: [{ window: { windowId: 'window-1' }, visibility: 'shown' }] } }
    })
    access.endAllOf({ kind: 'client', clientId })
    await expect(client.callTool({ name: 'view_show', arguments: {} })).resolves.toMatchObject({
      structuredContent: { ok: false, reason: 'access-revoked' }
    })
    await clientTokens.revoke(clientId)
    await expect(client.callTool({ name: 'view_show', arguments: {} })).resolves.toMatchObject({
      structuredContent: { ok: false, reason: 'no-caller' }
    })
  })

  it('view_capture (agenten-zugriff/09): erst mit „Sehen“, dann Text und Bild als Inhalt, Maße im Wert', async () => {
    const { client, views, open, access, clientId } = await setup()
    views.changed(open(1, U, { focused: true }), { subject: { kind: 'file', entry: 'README.md' }, included: true })
    access.grant({ kind: 'client', clientId }, U, 'view')
    await expect(client.callTool({ name: 'view_capture', arguments: {} })).resolves.toMatchObject({
      isError: true,
      structuredContent: { ok: false, reason: 'access-pending' }
    })
    access.grant({ kind: 'client', clientId }, U, 'see')
    const answer = await client.callTool({ name: 'view_capture', arguments: {} })
    expect(answer).toMatchObject({
      structuredContent: { ok: true, result: { image: { mimeType: 'image/png', width: 1568, height: 941 } } },
      content: [{ type: 'text' }, { type: 'image', mimeType: 'image/png' }]
    })
    views.changed(open(2, U, { minimized: true }), { subject: { kind: 'page', page: 'archive' }, included: true })
    await expect(client.callTool({ name: 'view_capture', arguments: { window: 'window-2' } })).resolves.toMatchObject({
      isError: true,
      structuredContent: { ok: false, reason: 'window-hidden' }
    })
  })

  it('ohne Fenster no-window, auch das passt zum outputSchema', async () => {
    const { client, access, clientId } = await setup()
    access.grant({ kind: 'client', clientId }, U, 'view')
    await expect(client.callTool({ name: 'view_show', arguments: {} })).resolves.toMatchObject({
      isError: true,
      structuredContent: { ok: false, reason: 'no-window' }
    })
  })
})
