/**
 * Die Route des MCP-Endpunkts (mcp-server/03): Zustand lesen, Start und Stopp, „Token erneuern“ und der Hinweis beim
 * Start, dazu Überwachung und „Verbindungen trennen“ (mcp-server/06), auf dem echten Router gegen den Vertrag.
 */
import { describe, expect, it, vi } from 'vitest'
import { mcpEndpoint as contract } from '@src/shared/contract/mcp-endpoint'
import { createMcpEndpoint } from '@src/main/mcp-endpoint'
import { routeMcpEndpoint } from '@src/main/ipc/routes/mcp-endpoint'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'
import { emptyToolServer, fakeMcpHttpHost, memoryTokenFile } from '@tests/fakes/mcp-endpoint'

function setup(autoStart = false) {
  const http = fakeMcpHttpHost()
  const endpoint = createMcpEndpoint({
    http,
    tokenFile: memoryTokenFile(),
    log: { info: vi.fn(), error: vi.fn() },
    port: () => 47615,
    autoStart: () => autoStart
  })
  const route = routeHarness((router) => routeMcpEndpoint(router, endpoint))
  return { http, endpoint, route, page: fakePage(1) }
}

describe('Route des MCP-Endpunkts', () => {
  it('liest den Zustand ab Werk als aus', async () => {
    const { route, page } = setup()
    expect(await route.call(contract.state, undefined, page)).toEqual({ state: 'off' })
  })

  it('startet und stoppt; der Zustand ist danach lesbar', async () => {
    const { route, page } = setup()
    expect(await route.call(contract.start, undefined, page)).toEqual({ state: 'running', port: 47615 })
    expect(await route.call(contract.state, undefined, page)).toEqual({ state: 'running', port: 47615 })
    expect(await route.call(contract.stop, undefined, page)).toEqual({ state: 'stopped' })
  })

  it('erneuert den Token', async () => {
    const { route, page } = setup()
    expect(await route.call(contract.renewToken, undefined, page)).toEqual({ ok: true })
  })

  it('liest den Token nur für die Zeile zum Kopieren, in der Form des Vertrags (07)', async () => {
    const { route, page } = setup()
    const read = await route.call(contract.token, undefined, page)
    expect(read).toEqual({ token: expect.stringMatching(/^mm_[A-Za-z0-9_-]{43}$/) })
    expect(contract.token.reads).toBe(true)
    expect(contract.token.clients).toEqual(['window'])
  })

  it('gibt den Hinweis beim Start einmal, dem ersten Fenster, das fragt', async () => {
    const { route, page, http, endpoint } = setup(true)
    http.failNext('port-in-use')
    await endpoint.startWithApp()
    expect(await route.call(contract.startupHint, undefined, page)).toEqual({ port: 47615 })
    expect(await route.call(contract.startupHint, undefined, fakePage(2))).toBeNull()
  })

  it('liefert die Überwachung in der Form des Vertrags, auch ohne gebundenen Endpunkt', async () => {
    const { route, page, endpoint } = setup()
    endpoint.mount('inbox', emptyToolServer())
    expect(await route.call(contract.monitor, undefined, page)).toEqual({
      clients: [],
      servers: {
        extensions: { mounted: false, tools: [], callCount: 0, calls: [] },
        inbox: { mounted: true, tools: [], callCount: 0, calls: [] },
        minimap: { mounted: false, tools: [], callCount: 0, calls: [] }
      }
    })
  })

  it('trennt die Verbindungen eines Servers oder alle', async () => {
    const { route, page, http } = setup()
    await route.call(contract.start, undefined, page)
    expect(await route.call(contract.disconnect, { server: 'inbox' }, page)).toEqual({ ok: true })
    expect(await route.call(contract.disconnect, {}, page)).toEqual({ ok: true })
    expect(http.disconnects).toEqual(['inbox', 'all'])
  })
})
