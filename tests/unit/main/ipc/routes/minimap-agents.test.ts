/** Die Route der Agenten-Verwaltung: die Agenten der Umgebung des Fensters, jede Änderung an jedes Fenster. */
import { describe, expect, it, vi } from 'vitest'
import { routeMinimapAgents } from '@src/main/ipc/routes/minimap-agents'
import { absolutePath } from '@src/shared/brands'
import { minimapAgents as contract, type AgentOverview } from '@src/shared/contract/minimap-agents'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const root = absolutePath('/projects/demo')
const agent: AgentOverview = {
  id: 'assistant',
  name: 'Minimap',
  status: 'brain-failed',
  fault: 'rate-limited',
  brain: true,
  why: { at: 1, steps: [{ kind: 'fact', predicate: 'thought-ended', holds: true }] }
}

describe('Route der Agenten-Verwaltung', () => {
  it('nennt die Agenten der Umgebung und meldet Änderungen nur Fenstern mit einer', async () => {
    const shown = fakePage(1)
    const start = fakePage(2)
    const listeners = new Set<() => void>()
    const overview = vi.fn(async () => [agent])
    const agents = {
      overview,
      stop: () => false,
      onChange(listener: () => void) {
        listeners.add(listener)
        return { dispose: () => void listeners.delete(listener) }
      }
    }
    const registry = {
      pages: () => [shown, start],
      environmentOf: (page: { id: unknown }) => (page.id === shown.id ? { path: root } : null)
    }
    let route: { dispose(): void } | undefined
    const harness = routeHarness((router) => {
      route = routeMinimapAgents(router, agents, registry as never)
      return route
    })
    expect(await harness.call(contract.list, undefined, shown)).toEqual([agent])
    expect(await harness.call(contract.list, undefined, start)).toEqual([])
    expect(overview).toHaveBeenCalledExactlyOnceWith(root)
    for (const listener of listeners) listener()
    await vi.waitFor(() => expect(shown.send).toHaveBeenCalledWith(contract.changed.channel, [agent]))
    expect(start.send).not.toHaveBeenCalled()
    route!.dispose()
    expect(listeners.size).toBe(0)
  })

  it('stoppt einen Gedanken nur in der Umgebung des rufenden Fensters', async () => {
    const shown = fakePage(1)
    const start = fakePage(2)
    const stop = vi.fn((_environment: string, { message }: { message: string }) => message === 'm1')
    const agents = { overview: async () => [], stop, onChange: () => ({ dispose: () => undefined }) }
    const registry = {
      pages: () => [shown, start],
      environmentOf: (page: { id: unknown }) => (page.id === shown.id ? { path: root } : null)
    }
    const harness = routeHarness((router) => routeMinimapAgents(router, agents, registry as never))
    const thought = { agent: 'assistant', chat: 'c1', message: 'm1' }
    expect(await harness.call(contract.stop, thought, shown)).toEqual({ ok: true })
    expect(await harness.call(contract.stop, { ...thought, message: 'm2' }, shown)).toEqual({ reason: 'not-running' })
    expect(await harness.call(contract.stop, thought, start)).toEqual({ reason: 'not-running' })
    expect(stop.mock.calls.map(([environment]) => environment)).toEqual([root, root])
  })

  it('hat ohne Laufzeit keine Agenten', async () => {
    const harness = routeHarness((router) =>
      routeMinimapAgents(router, undefined, { pages: () => [], environmentOf: () => ({ path: root }) } as never)
    )
    expect(await harness.call(contract.list, undefined, fakePage(1))).toEqual([])
  })
})
