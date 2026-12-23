/**
 * Die Agenten-API im Zusammenbau (agenten-zugriff/14): Der Schalter `mcpServerMinimap` hängt den Server `minimap`
 * unter `/mcp/minimap` ein und aus wie die anderen Server. Ohne Erkennung der Aufrufer
 * (Ticket 15) erkennt `nobodyCalls` niemanden. Die Überwachung führt den Grund.
 */
import { describe, expect, it, vi } from 'vitest'
import { composeAgentApi, nobodyCalls } from '@src/main/app/agent-api-parts'
import { createMcpEndpoint } from '@src/main/mcp-endpoint'
import type { McpHttpRequest } from '@src/main/ports/mcp-endpoint'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import type { SettingKey } from '@src/shared/settings'
import { fakeMcpHttpHost, memoryTokenFile } from '@tests/fakes/mcp-endpoint'
import { noViews } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'

const VALID = 'mm_' + 'Q'.repeat(43)

const request: McpHttpRequest = {
  method: 'POST',
  path: '/mcp/minimap',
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
  let value = on
  const listeners = new Set<(key: SettingKey) => void>()
  const settings = {
    get: (() => value) as never,
    onSet(listener: (key: SettingKey) => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    }
  }
  const set = (next: boolean) => {
    value = next
    for (const listener of listeners) listener('mcpServerMinimap')
  }
  const check = vi.fn(() => ({ ok: true, level: 'view' }) as const)
  const api = composeAgentApi({
    endpoint,
    settings,
    access: { check },
    callerOf: nobodyCalls,
    views: noViews,
    capture: fakeWindowCapture().capture
  })
  await endpoint.start()
  const admit = () => http.handlers()!.admit(request)
  return { api, endpoint, http, set, admit, check }
}

describe('Schalter des Servers minimap am MCP-Endpunkt (agenten-zugriff/14)', () => {
  it('an ab Werk: /mcp/minimap ist eingehängt, mit den Werkzeugen des Katalogs', async () => {
    const { admit, endpoint } = await setup()
    expect(admit()).toMatchObject({ server: 'minimap' })
    expect(endpoint.monitor().servers.minimap).toMatchObject({
      mounted: true,
      tools: ['view_windows', 'view_show', 'view_capture']
    })
  })

  it('aus: server-disabled, offene Verbindungen enden; an wieder eingehängt; der Abbau hängt aus', async () => {
    const { admit, set, http, api } = await setup()
    set(false)
    await Promise.resolve()
    expect(admit()).toEqual({ reason: 'server-disabled' })
    expect(http.disconnects).toEqual(['minimap'])
    set(true)
    expect(admit()).toMatchObject({ server: 'minimap' })
    api.dispose()
    expect(admit()).toEqual({ reason: 'server-disabled' })
    expect((await setup(false)).admit()).toEqual({ reason: 'server-disabled' })
  })

  it('ohne Erkennung antwortet view_show no-caller, ein unbekanntes Werkzeug unknown-operation, ohne Frage nach dem Zugriff', async () => {
    const { admit, endpoint, check, api } = await setup()
    const admitted = admit()
    if ('reason' in admitted) throw new Error(admitted.reason)
    const client = { session: 's', server: 'minimap' as const, name: 'codex', version: '1' }
    const reply = await admitted.handler.call({ tool: 'view_show', arguments: {}, client, folder: '/u' })
    expect(reply).toMatchObject({ isError: true, structured: { apiVersion: AGENT_API_VERSION, reason: 'no-caller' } })
    const unknown = await admitted.handler.call({ tool: 'view_nope', arguments: {}, client, folder: '/u' })
    expect(unknown).toMatchObject({
      isError: true,
      structured: { apiVersion: AGENT_API_VERSION, reason: 'unknown-operation' }
    })
    await expect(api.gate.answer({ operation: 'x.y', caller: { reason: 'no-caller' }, input: {} })).resolves.toEqual({
      reason: 'unknown-operation'
    })
    expect(nobodyCalls({ tool: 'view_show', arguments: {}, client, folder: '/u' })).toEqual({ reason: 'no-caller' })
    expect(check).not.toHaveBeenCalled()
    expect(endpoint.monitor().servers.minimap.calls.map(({ outcome }) => outcome)).toEqual([
      'unknown-operation',
      'no-caller'
    ])
  })
})
