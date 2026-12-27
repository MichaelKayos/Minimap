/**
 * Der Server „extensions“ am MCP-Endpunkt im Zusammenbau (mcp-server/04, Q5): Sein Schalter hängt ihn ein und aus.
 * Aus weist `/mcp/extensions` mit `server-disabled` ab und trennt seine Verbindungen; an lässt neue Anfragen wieder
 * zu. Offen sind die Umgebungen der Fenster; ein Ordner anderswo ist `folder-not-open`, und die Überwachung führt
 * den Grund.
 */
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { extensionToolsHttpServer } from '@src/main/adapters/extension-tools/http-server'
import { serveExtensionToolsOverHttp } from '@src/main/app/extension-tools-http'
import { createMcpEndpoint } from '@src/main/mcp-endpoint'
import type { McpHttpRequest } from '@src/main/ports/mcp-endpoint'
import type { WindowRegistry } from '@src/main/ports/window-registry'
import { pathPlatformFor } from '@src/shared/path-containment'
import { absolutePath } from '@src/shared/brands'
import type { SettingKey } from '@src/shared/settings'
import { fakeMcpHttpHost, memoryTokenFile } from '@tests/fakes/mcp-endpoint'

const VALID = 'mm_' + 'Q'.repeat(43)

let root: string
beforeEach(() => void (root = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-ext-wiring-')))))
afterEach(() => rmSync(root, { recursive: true, force: true }))

const request: McpHttpRequest = {
  method: 'POST',
  path: '/mcp/extensions',
  host: '127.0.0.1:47615',
  origin: undefined,
  authorization: `Bearer ${VALID}`
}

async function setup(on = true) {
  const http = fakeMcpHttpHost()
  const endpoint = createMcpEndpoint({
    http,
    tokenFile: memoryTokenFile(VALID),
    log: { info: vi.fn(), error: vi.fn() },
    port: () => 47615,
    autoStart: () => false
  })
  const values = { mcpServerExtensions: on }
  const listeners = new Set<(key: SettingKey) => void>()
  const settings = {
    get: ((key: 'mcpServerExtensions') => values[key]) as never,
    onSet(listener: (key: SettingKey) => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    }
  }
  const set = (value: boolean) => {
    values.mcpServerExtensions = value
    for (const listener of listeners) listener('mcpServerExtensions')
  }
  const pages = [{ environment: { path: absolutePath(root) } }] as ReturnType<WindowRegistry['environmentPages']>
  const served = serveExtensionToolsOverHttp({
    server: extensionToolsHttpServer,
    endpoint,
    settings,
    tools: { atEndpoint: () => ({ reason: 'not-development-folder' }) },
    registry: { environmentPages: () => pages },
    platform: pathPlatformFor(process.platform),
    template: '/app/packages/extension-api/template'
  })
  await endpoint.start()
  const admit = () => http.handlers()!.admit(request)
  return { endpoint, http, served, set, admit }
}

describe('Schalter des Servers „extensions“ am MCP-Endpunkt (mcp-server/04)', () => {
  it('an ab Werk: /mcp/extensions ist eingehängt und nennt die Werkzeuge', async () => {
    const { admit, endpoint } = await setup()
    expect(admit()).toMatchObject({ server: 'extensions' })
    expect(endpoint.monitor().servers.extensions).toMatchObject({ mounted: true })
    expect(endpoint.monitor().servers.extensions.tools).toContain('extension_status')
  })

  it('aus: neue Anfragen bekommen server-disabled, offene Verbindungen dieses Servers enden', async () => {
    const { admit, set, http } = await setup()
    set(false)
    await Promise.resolve()
    expect(admit()).toEqual({ reason: 'server-disabled' })
    expect(http.disconnects).toEqual(['extensions'])
    set(true)
    expect(admit()).toMatchObject({ server: 'extensions' })
  })

  it('ausgeschaltet gestartet ist er nicht eingehängt; der Abbau hängt ihn aus', async () => {
    const off = await setup(false)
    expect(off.admit()).toEqual({ reason: 'server-disabled' })
    const on = await setup()
    on.served.dispose()
    expect(on.admit()).toEqual({ reason: 'server-disabled' })
  })

  it('ein Ordner, der kein offenes Fenster hat, ist folder-not-open; die Überwachung führt den Grund', async () => {
    const { admit, endpoint } = await setup()
    const admitted = admit()
    if ('reason' in admitted) throw new Error(admitted.reason)
    const client = { session: 's', server: 'extensions' as const, name: 'codex', version: '1' }
    const call = (folder: string) => admitted.handler.call({ tool: 'extension_status', arguments: {}, client, folder })
    expect(await call(join(root, '..'))).toMatchObject({ isError: true, structured: { reason: 'folder-not-open' } })
    expect(await call(root)).toMatchObject({ structured: { reason: 'not-development-folder' } })
    expect(endpoint.monitor().servers.extensions.calls.map(({ outcome }) => outcome)).toEqual([
      'not-development-folder',
      'folder-not-open'
    ])
  })
})
