/**
 * Die Inbox unter `/mcp/inbox` (mcp-server/05) mit einem Ersatz für die Verbindung zum Koordinator: dieselben
 * Werkzeuge, Schemas, Gründe und Antworten wie über stdio; der Ordner aus `X-Minimap-Folder` muss eine offene Umgebung
 * sein, sonst erreicht nichts den Koordinator. Jede MCP-Sitzung bekommt ihre eigene Verbindung mit eigenem Schlüssel
 * und der Herkunft `http`; sie endet mit der Sitzung.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inboxHttpServer } from '@src/main/adapters/inbox-stdio/http-server'
import { inboxReply } from '@src/main/adapters/inbox-stdio/reply'
import type { InboxConnection, InboxIdentity, InboxResult } from '@src/main/ports/inbox-host'
import type { McpClient } from '@src/main/ports/mcp-endpoint'
import { pathPlatformFor } from '@src/shared/path-containment'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { INBOX_TOOL_REASONS } from '@src/shared/agent-inbox/reasons'
import { MCP_CALL_REASONS } from '@src/shared/mcp/monitor'

let root: string
let environment: AbsolutePath
beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-inbox-http-')))
  environment = absolutePath(join(root, 'projekt'))
  mkdirSync(environment)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

/** Werkzeuge wie aus dem Kern (`inboxMcpTools`); der Vergleich mit dem echten Satz steht im Integrationstest. */
const tools = [
  { name: 'get_inbox_info', description: 'Version prüfen.', inputSchema: { properties: { versions: {} } } },
  { name: 'register_agent', description: 'Zugang beantragen.', inputSchema: { properties: { name: {} } } }
]

const client = (session: string): McpClient => ({ session, server: 'inbox', name: 'Prüfclient', version: '1' })

function setup(answer: (input: unknown) => unknown = () => ({ value: { version: 2 } })) {
  const identities: InboxIdentity[] = []
  const contexts: AbsolutePath[] = []
  const closes = vi.fn()
  let refuse: InboxResult<InboxConnection> | undefined
  const connect = vi.fn(async (context: AbsolutePath, identity: InboxIdentity) => {
    contexts.push(context)
    identities.push(identity)
    if (refuse) return refuse
    return { value: { request: async (input: unknown) => answer(input), close: closes } }
  })
  const server = inboxHttpServer({
    tools,
    environments: () => [environment],
    platform: pathPlatformFor(process.platform),
    connect
  })
  // `null`: ohne Kopfzeile.
  const call = (session: string, tool: string, folder: string | null = environment) =>
    server.call({ tool, arguments: { versions: [2] }, client: client(session), folder: folder ?? undefined })
  return { server, call, connect, identities, contexts, closes, refuse: (r: typeof refuse) => (refuse = r) }
}

describe('Inbox über HTTP', () => {
  it('bietet die Werkzeuge des Kerns unverändert unter dem Namen des stdio-Programms', () => {
    const { server } = setup()
    expect(server).toMatchObject({ name: 'minimap-inbox', version: '2.0.0' })
    expect(server.tools()).toEqual(tools)
  })

  it('antwortet in derselben Form wie über stdio, auch mit Grund', async () => {
    const answers: unknown[] = [{ value: { version: 2, actor: 'agent:a' } }, { reason: 'unauthorized' }, { kaputt: 1 }]
    const { call } = setup(() => answers.shift())
    expect(await call('s', 'get_inbox_info')).toEqual(inboxReply({ value: { version: 2, actor: 'agent:a' } }))
    expect(await call('s', 'list_messages')).toEqual({
      isError: true,
      structured: { reason: 'unauthorized' },
      text: 'unauthorized'
    })
    expect(await call('s', 'list_messages')).toMatchObject({ isError: true, structured: { reason: 'unavailable' } })
  })

  it('kennt jeden Grund der Inbox auch in der Überwachung', () => {
    for (const reason of INBOX_TOOL_REASONS) expect(MCP_CALL_REASONS).toContain(reason)
  })

  it('ohne Kopfzeile folder-missing, mit fremdem Ordner folder-not-open; der Koordinator bleibt unberührt', async () => {
    const { call, connect } = setup()
    expect(await call('s', 'send_message', null)).toMatchObject({ structured: { reason: 'folder-missing' } })
    expect(await call('s', 'send_message', '')).toMatchObject({ structured: { reason: 'folder-missing' } })
    expect(await call('s', 'send_message', root)).toMatchObject({ structured: { reason: 'folder-not-open' } })
    expect(await call('s', 'send_message', join(root, 'fehlt'))).toMatchObject({
      structured: { reason: 'folder-not-open' }
    })
    expect(await call('s', 'send_message', 'projekt')).toMatchObject({ structured: { reason: 'folder-not-open' } })
    expect(connect).not.toHaveBeenCalled()
  })

  it('eine nicht erweiterte Variable im Ordner (unter Windows ohne PWD) ist folder-unexpanded', async () => {
    const { call, connect } = setup()
    expect(await call('s', 'send_message', '${PWD}')).toMatchObject({
      isError: true,
      structured: { reason: 'folder-unexpanded' },
      text: 'folder-unexpanded'
    })
    // Ein Pfad, der nur so aussieht, ist ein gewöhnlicher Ordner, der nicht offen ist.
    expect(await call('s', 'send_message', '/home/${PWD}')).toMatchObject({ structured: { reason: 'folder-not-open' } })
    expect(MCP_CALL_REASONS).toContain('folder-unexpanded')
    expect(connect).not.toHaveBeenCalled()
  })

  it('verbindet je Sitzung einmal, mit eigenem flüchtigem Schlüssel und der Herkunft http', async () => {
    const { call, connect, identities, contexts } = setup()
    await Promise.all([call('a', 'get_inbox_info'), call('a', 'get_inbox_info'), call('b', 'get_inbox_info')])
    await call('a', 'get_inbox_info', join(environment, '..', 'projekt'))
    expect(connect).toHaveBeenCalledTimes(2)
    expect(contexts).toEqual([environment, environment])
    for (const identity of identities) expect(identity).toMatchObject({ ephemeral: true, origin: 'http' })
    expect(identities[0]!.publicKey).not.toBe(identities[1]!.publicKey)
    expect(identities[0]).not.toHaveProperty('managed', true)
  })

  it('gibt eine abgelehnte Verbindung als Grund weiter und versucht es beim nächsten Aufruf neu', async () => {
    const { call, connect, refuse } = setup()
    refuse({ reason: 'conflict' })
    expect(await call('a', 'send_message')).toEqual(inboxReply({ reason: 'conflict' }))
    refuse(undefined)
    expect(await call('a', 'get_inbox_info')).toMatchObject({ isError: false })
    expect(connect).toHaveBeenCalledTimes(2)
  })

  it('beendet die Verbindung mit ihrer Sitzung und alle beim Aushängen', async () => {
    const { server, call, closes } = setup()
    await call('a', 'get_inbox_info')
    await call('b', 'get_inbox_info')
    server.closed?.(client('a'))
    await vi.waitFor(() => expect(closes).toHaveBeenCalledTimes(1))
    server.closed?.(client('a'))
    server.dispose()
    await vi.waitFor(() => expect(closes).toHaveBeenCalledTimes(2))
  })

  it('endet die Sitzung, während ein Aufruf den Ordner prüft, erreicht er den Koordinator nicht', async () => {
    const { server, call, connect } = setup()
    const running = call('a', 'send_message')
    server.closed?.(client('a'))
    expect(await running).toEqual(inboxReply({ reason: 'unavailable' }))
    expect(connect).not.toHaveBeenCalled()
  })

  it('wird die Inbox ausgehängt, während die Verbindung entsteht, geht der Aufruf nicht hinaus und sie endet', async () => {
    const answer = vi.fn(() => ({ value: { version: 2 } }))
    const { server, call, connect, closes } = setup(answer)
    let opened = (): void => {}
    const gate = new Promise<void>((resolve) => (opened = resolve))
    const plain = connect.getMockImplementation()!
    connect.mockImplementationOnce(async (context, identity) => {
      await gate
      return plain(context, identity)
    })
    const running = call('a', 'send_message')
    await vi.waitFor(() => expect(connect).toHaveBeenCalledTimes(1))
    server.dispose()
    opened()
    expect(await running).toEqual(inboxReply({ reason: 'unavailable' }))
    expect(answer).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(closes).toHaveBeenCalledTimes(1))
  })

  it('nach dem Aushängen und erneutem Einhängen nimmt derselbe Server wieder Aufrufe an', async () => {
    const { server, call } = setup()
    server.dispose()
    expect(await call('a', 'get_inbox_info')).toMatchObject({ isError: false })
  })
})
