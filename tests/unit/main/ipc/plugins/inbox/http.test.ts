/**
 * Der Schalter der Inbox am MCP-Endpunkt (mcp-server/05, Q5): an ab Werk hängt `/mcp/inbox` ein, mit denselben
 * Werkzeugen wie über stdio. Aus weist neue Anfragen mit `server-disabled` ab, trennt die Verbindungen des Servers und
 * beendet seine Verbindungen zum Koordinator; der Abbau (Inbox abgeschaltet, App endet) ebenso. Offen sind die
 * Umgebungen der Fenster; jeder Aufruf geht an den Koordinator der App, mit Grund in der Überwachung.
 */
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inboxHttpServer } from '@src/main/adapters/inbox-stdio/http-server'
import { inboxMcpTools } from '@src/main/agent-inbox'
import { serveInboxOverHttp } from '@src/main/ipc/plugins/inbox/http'
import { createMcpEndpoint } from '@src/main/mcp-endpoint'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createSettings } from '@src/main/settings'
import { request as contractRequest } from '@src/shared/contract/define'
import { definePlugin } from '@src/shared/plugins/define'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import type { InboxHttpParts } from '@src/main/ports/inbox-host'
import type { McpHttpRequest } from '@src/main/ports/mcp-endpoint'
import type { WindowRegistry } from '@src/main/ports/window-registry'
import { absolutePath } from '@src/shared/brands'
import { SETTINGS, type SettingKey } from '@src/shared/settings'
import * as v from 'valibot'
import { fakeMcpHttpHost, memoryTokenFile } from '@tests/fakes/mcp-endpoint'

const VALID = 'mm_' + 'Q'.repeat(43)
const request: McpHttpRequest = {
  method: 'POST',
  path: '/mcp/inbox',
  host: '127.0.0.1:47615',
  origin: undefined,
  authorization: `Bearer ${VALID}`
}

let root: string
beforeEach(() => void (root = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-inbox-wiring-')))))
afterEach(() => rmSync(root, { recursive: true, force: true }))

async function setup(on = true) {
  const http = fakeMcpHttpHost()
  const endpoint = createMcpEndpoint({
    http,
    tokenFile: memoryTokenFile(VALID),
    log: { info: vi.fn(), error: vi.fn() },
    port: () => 47615,
    autoStart: () => false
  })
  const values = { mcpServerInbox: on }
  const listeners = new Set<(key: SettingKey) => void>()
  const settings = {
    get: ((key: 'mcpServerInbox') => values[key]) as never,
    onSet(listener: (key: SettingKey) => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    }
  }
  const set = (value: boolean) => {
    values.mcpServerInbox = value
    for (const listener of listeners) listener('mcpServerInbox')
  }
  const close = vi.fn()
  const connect = vi.fn(async () => ({
    value: { request: async () => ({ reason: 'unauthorized' }), close }
  }))
  const pages = [{ environment: { path: absolutePath(root) } }] as ReturnType<WindowRegistry['environmentPages']>
  const disposals: number[] = []
  const server = (parts: InboxHttpParts) => {
    const real = inboxHttpServer(parts)
    return { ...real, dispose: () => (disposals.push(1), real.dispose()) }
  }
  const served = serveInboxOverHttp({
    server,
    coordinator: { connect },
    endpoint,
    settings,
    registry: { environmentPages: () => pages },
    platform: process.platform
  })
  await endpoint.start()
  const admit = () => http.handlers()!.admit(request)
  return { endpoint, http, served, set, admit, connect, close, disposals }
}

const client = { session: 's', server: 'inbox' as const, name: 'claude-code', version: '2' }

describe('Schalter der Inbox am MCP-Endpunkt (mcp-server/05)', () => {
  it('an ab Werk: /mcp/inbox ist eingehängt und nennt die Werkzeuge des stdio-Programms', async () => {
    expect(v.parse(SETTINGS.mcpServerInbox, undefined)).toBe(true)
    const { admit, endpoint } = await setup()
    expect(admit()).toMatchObject({ server: 'inbox' })
    expect(endpoint.monitor().servers.inbox).toMatchObject({ mounted: true })
    expect(endpoint.monitor().servers.inbox.tools).toEqual(inboxMcpTools.map((tool) => tool.name))
  })

  it('ruft den Koordinator der App für eine offene Umgebung und führt Gründe in der Überwachung', async () => {
    const { admit, endpoint, connect } = await setup()
    const admitted = admit()
    if ('reason' in admitted) throw new Error(admitted.reason)
    const call = (folder?: string) => admitted.handler.call({ tool: 'list_messages', arguments: {}, client, folder })
    expect(await call()).toMatchObject({ structured: { reason: 'folder-missing' } })
    expect(await call(join(root, '..'))).toMatchObject({ structured: { reason: 'folder-not-open' } })
    expect(await call(root)).toMatchObject({ structured: { reason: 'unauthorized' } })
    expect(connect).toHaveBeenCalledWith(root, expect.objectContaining({ origin: 'http', ephemeral: true }))
    expect(endpoint.monitor().servers.inbox.calls.map(({ outcome }) => outcome)).toEqual([
      'unauthorized',
      'folder-not-open',
      'folder-missing'
    ])
  })

  it('endet eine Sitzung, endet ihre Verbindung zum Koordinator', async () => {
    const { admit, http, close } = await setup()
    const admitted = admit()
    if ('reason' in admitted) throw new Error(admitted.reason)
    await admitted.handler.call({ tool: 'get_inbox_info', arguments: {}, client, folder: root })
    http.handlers()!.sessionClosed?.(client)
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1))
  })

  it('aus: server-disabled, die Verbindungen des Servers und zum Koordinator enden; an hängt wieder ein', async () => {
    const { admit, set, http, close, disposals } = await setup()
    const admitted = admit()
    if ('reason' in admitted) throw new Error(admitted.reason)
    await admitted.handler.call({ tool: 'get_inbox_info', arguments: {}, client, folder: root })
    set(false)
    await Promise.resolve()
    expect(admit()).toEqual({ reason: 'server-disabled' })
    expect(http.disconnects).toEqual(['inbox'])
    expect(disposals).toHaveLength(1)
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1))
    set(true)
    expect(admit()).toMatchObject({ server: 'inbox' })
  })

  it('ausgeschaltet gestartet ist sie nicht eingehängt; der Abbau hängt sie aus', async () => {
    const off = await setup(false)
    expect(off.admit()).toEqual({ reason: 'server-disabled' })
    const on = await setup()
    on.served.dispose()
    expect(on.admit()).toEqual({ reason: 'server-disabled' })
    expect(on.disposals).toHaveLength(1)
  })
})

/**
 * `/mcp/inbox` startet mit der Inbox (erweiterungen/41, Entscheidung 4): Die Inbox hängt den Server in ihrem
 * `provides` ein (`serveInboxOverHttp`, `plugins/inbox/index.ts`), und `provides` läuft erst beim ersten Gebrauch
 * (erweiterungen/19): beim ersten offenen Ordner oder bei der ersten Route. Die Probe baut denselben Zusammenbau mit
 * dem echten Schalter der Haupt-Teile und dem echten Endpunkt nach.
 */
describe('/mcp/inbox startet mit der Inbox (erweiterungen/41)', () => {
  const ping = contractRequest('probe.ping', { in: v.string(), out: v.string() })
  const plugin = definePlugin({
    id: 'probe',
    contract: { probe: { ping } },
    messages: { de: {}, en: {} },
    settings: {},
    menuCommands: {},
    pages: {}
  })

  async function lateSetup(on = true) {
    const http = fakeMcpHttpHost()
    const log = { info: vi.fn(), error: vi.fn() }
    const endpoint = createMcpEndpoint({
      http,
      tokenFile: memoryTokenFile(VALID),
      log,
      port: () => 47615,
      autoStart: () => false
    })
    const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
    settings.set('mcpServerInbox', on)
    const connect = vi.fn(async () => ({
      value: { request: async () => ({ reason: 'unauthorized' }), close: vi.fn() }
    }))
    const probe = defineMainPlugin(plugin, {
      provides: ({ own }) =>
        void own(
          serveInboxOverHttp({
            server: inboxHttpServer,
            coordinator: { connect },
            endpoint,
            settings,
            registry: { environmentPages: () => [] },
            platform: process.platform
          })
        ),
      routes: (router) => ({ probe: router.area(plugin.contract.probe, { ping: (input) => input }) }),
      contributes: { environmentOpened: () => ({ dispose: () => undefined }) }
    })
    const contributions = createPluginContributions(log)
    const route = routeHarness(
      (router) => void switchMainPlugins([probe], router, {}, log, { settings, contributions })
    )
    await endpoint.start()
    const admit = () => http.handlers()!.admit(request)
    const mounted = () => endpoint.monitor().servers.inbox.mounted
    return { admit, mounted, contributions, route, settings }
  }

  it('vor dem ersten Ordner und vor der ersten Route nicht eingehängt: server-disabled', async () => {
    const { admit, mounted } = await lateSetup()
    expect(mounted()).toBe(false)
    expect(admit()).toEqual({ reason: 'server-disabled' })
  })

  it('der erste offene Ordner hängt ihn ein, ein zweiter nicht noch einmal', async () => {
    const { admit, mounted, contributions } = await lateSetup()
    contributions.environmentOpened(absolutePath(root))
    expect(mounted()).toBe(true)
    expect(admit()).toMatchObject({ server: 'inbox' })
    contributions.environmentOpened(absolutePath(join(root, 'zwei')))
    expect(mounted()).toBe(true)
  })

  it('die erste Route der Inbox hängt ihn ein', async () => {
    const { mounted, route } = await lateSetup()
    expect(await route.call(ping, 'a', fakePage(1))).toBe('a')
    expect(mounted()).toBe(true)
  })

  it('mit dem Schalter mcpServerInbox aus bleibt er auch nach dem Start ausgehängt', async () => {
    const { admit, mounted, contributions } = await lateSetup(false)
    contributions.environmentOpened(absolutePath(root))
    expect(mounted()).toBe(false)
    expect(admit()).toEqual({ reason: 'server-disabled' })
  })
})
