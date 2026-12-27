import { freeTickets } from '@tests/fakes/ticket-claims'
import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
/**
 * Die Verdrahtung der Auslöser mit dem Strom des Hauptprozesses (architecture/129): Der erste Monitor einer Umgebung
 * holt nach, `environment.opened` holt erneut nach, jedes andere Ereignis weckt; `since` und der neueste Cursor gehen
 * an die Quellen der Auslöser.
 */
import { describe, expect, it, vi } from 'vitest'
import type * as Workflows from '@src/main/workflows'
import { routeWorkflowRuns, type TriggerFeed } from '@src/main/ipc/routes/workflow-runs'
import type { WindowRegistry } from '@src/main/ports/window-registry'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import { workflowRuns } from '@src/shared/contract/workflow-runs'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const monitor = {
  open: vi.fn(async () => undefined),
  wake: vi.fn(async () => undefined),
  tick: vi.fn(async () => undefined),
  listed: vi.fn(async () => undefined),
  ready: undefined,
  triggers: { status: () => ({ actor: 'human:test', entries: [] }) }
}
const created = vi.hoisted(() => ({ parts: [] as unknown[] }))
vi.mock('@src/main/workflows', async (original) => ({
  ...(await original<typeof Workflows>()),
  createRunMonitor: (parts: unknown) => {
    created.parts.push(parts)
    return monitor
  }
}))

const environment = absolutePath('/a')
const page = fakePage(1)
const registry = {
  environmentOf: () => ({ name: 'a', path: environment }),
  environmentPages: () => [{ page, environment: { name: 'a', path: environment } }]
} as unknown as WindowRegistry
const event = (name: string, number: number, payload: object): CoreEvent => ({
  name,
  id: eventIdOf('t', number),
  at: 0,
  payload
})

describe('routeWorkflowRuns mit dem Strom der Ereignisse', () => {
  it('holt beim ersten Monitor und bei environment.opened nach, weckt bei jedem anderen Ereignis', async () => {
    let handler: ((event: CoreEvent) => void) | undefined
    const feed: TriggerFeed = {
      every: (next) => {
        handler = next
        return () => (handler = undefined)
      },
      since: vi.fn(async () => ({ reason: 'expired' as const }))
    }
    let relisted: ((root: typeof environment) => void) | undefined
    const stop = vi.fn()
    let routes: ReturnType<typeof routeWorkflowRuns> | undefined
    const harness = routeHarness((router) => {
      routes = routeWorkflowRuns(router as never, {
        claimTicket: freeTickets,
        registry,
        feed,
        list: {
          onListed: (next) => {
            relisted = next
            return { dispose: stop }
          }
        },
        workflows: jsonWorkflows(fakeAppData()),
        boardConfig: jsonBoardConfig(fakeAppData()),
        files: {} as never,
        git: { workflow: { head: vi.fn() } }
      })
    })
    await harness.call(workflowRuns.triggers, undefined, page)
    expect(monitor.open).toHaveBeenCalledTimes(1)
    const changed = event('files.changed', 1, { environment, folder: 'docs' })
    handler?.(changed)
    expect(monitor.wake).toHaveBeenCalledWith(changed, page)
    handler?.(event('environment.opened', 2, { environment }))
    expect(monitor.open).toHaveBeenCalledTimes(2)
    handler?.(event('environment.opened', 3, { environment: '/b' }))
    expect(monitor.open).toHaveBeenCalledTimes(2)
    const sources = (created.parts[0] as { triggers: Workflows.TriggerSources }).triggers
    expect(sources.latest?.()).toBe('t:3')
    expect(sources.since).toBe(feed.since)
    relisted?.(environment)
    relisted?.(absolutePath('/b'))
    expect(monitor.listed.mock.calls).toEqual([[page]])
    routes?.dispose()
    expect(stop).toHaveBeenCalledOnce()
    expect(handler).toBeUndefined()
  })
})
