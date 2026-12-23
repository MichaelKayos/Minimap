import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { fakeApi } from '../../../api-module'
import { mcpEndpoint } from '@src/shared/contract/mcp-endpoint'
import { agentDoor } from '@src/shared/contract/agent-door'
import { useMcpEndpointStore } from '@src/renderer/src/stores/mcp-endpoint'

const TOKEN = `mm_${'T'.repeat(43)}`
const idle = { mounted: false, tools: [], callCount: 0, calls: [] }

beforeEach(() => setActivePinia(createPinia()))

describe('Store des MCP-Endpunkts (mcp-server/07)', () => {
  it('ohne Folgen liest er nichts und meldet sich nirgends an (Q20)', () => {
    const api = fakeApi()
    const store = useMcpEndpointStore()
    expect(store.state).toEqual({ state: 'off' })
    expect(store.token).toBeUndefined()
    expect(api.mcpEndpoint.state).not.toHaveBeenCalled()
    expect(api.listeners('mcpEndpoint.stateChanged')).toBe(0)
  })

  it('folgt im Bereich des Aufrufers: liest Zustand, Bild und Token, meldet sich mit dem Bereich ab', async () => {
    const api = fakeApi()
    api.answer(mcpEndpoint.state, () => ({ state: 'running', port: 47615 }))
    api.answer(mcpEndpoint.token, () => ({ token: TOKEN }))
    const store = useMcpEndpointStore()
    const scope = effectScope()
    scope.run(() => store.follow())
    await flushPromises()
    expect(store.state).toEqual({ state: 'running', port: 47615 })
    expect(store.token).toBe(TOKEN)
    expect(api.listeners('mcpEndpoint.monitorChanged')).toBe(1)
    scope.stop()
    expect(api.listeners('mcpEndpoint.stateChanged')).toBe(0)
    expect(api.listeners('mcpEndpoint.monitorChanged')).toBe(0)
  })

  it('liest den Token neu, wenn ein anderes Fenster ihn erneuert hat', async () => {
    const api = fakeApi()
    api.answer(mcpEndpoint.token, () => ({ token: TOKEN }))
    const store = useMcpEndpointStore()
    const scope = effectScope()
    scope.run(() => store.follow())
    await flushPromises()
    const renewed = `mm_${'N'.repeat(43)}`
    api.answer(mcpEndpoint.token, () => ({ token: renewed }))
    api.emitEvent('mcp-endpoint.token-renewed', {})
    await flushPromises()
    expect(store.token).toBe(renewed)
    scope.stop()
    expect(api.listeners('mcp-endpoint.token-renewed')).toBe(0)
  })

  it('ein Ereignis vor der ersten Antwort ist neuer und bleibt stehen', async () => {
    const api = fakeApi()
    let answer: (value: { state: 'off' }) => void = () => undefined
    api.answer(mcpEndpoint.state, () => new Promise((resolve) => (answer = resolve)))
    const store = useMcpEndpointStore()
    effectScope().run(() => store.follow())
    api.emit('mcpEndpoint.stateChanged', { state: 'starting', port: 47615 })
    api.emit('mcpEndpoint.monitorChanged', {
      clients: [{ id: 1, server: 'inbox', name: null, version: null, since: 0, calls: 0 }],
      servers: { extensions: idle, inbox: idle, minimap: idle }
    })
    answer({ state: 'off' })
    await flushPromises()
    expect(store.state).toEqual({ state: 'starting', port: 47615 })
    expect(store.monitor.clients).toHaveLength(1)
  })
})

describe('Store des MCP-Endpunkts: lokale Tür (agenten-zugriff/16)', () => {
  it('liest den Zustand der Tür und folgt jedem Wechsel, nur solange er folgt', async () => {
    const api = fakeApi()
    api.answer(agentDoor.state, () => ({ state: 'opening' }))
    const store = useMcpEndpointStore()
    expect(store.door).toEqual({ state: 'opening' })
    const scope = effectScope()
    scope.run(() => store.follow())
    await flushPromises()
    expect(store.door).toEqual({ state: 'opening' })
    api.emit('agentDoor.stateChanged', { state: 'closed', reason: 'access-list-failed' })
    expect(store.door).toEqual({ state: 'closed', reason: 'access-list-failed' })
    scope.stop()
    expect(api.listeners('agentDoor.stateChanged')).toBe(0)
  })

  it('ein Wechsel vor der ersten Antwort ist neuer und bleibt stehen', async () => {
    const api = fakeApi()
    let answer: (value: { state: 'opening' }) => void = () => undefined
    api.answer(agentDoor.state, () => new Promise((resolve) => (answer = resolve)))
    const store = useMcpEndpointStore()
    effectScope().run(() => store.follow())
    api.emit('agentDoor.stateChanged', { state: 'open' })
    answer({ state: 'opening' })
    await flushPromises()
    expect(store.door).toEqual({ state: 'open' })
  })
})
