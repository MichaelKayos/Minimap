// Ticket 04: Die Routen des App-Rahmens zählen nur die Umgebung des Fensters und prüfen Ein- und Ausgaben am Vertrag.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createStoredController } from '@src/main/interaction-mcp'
import { routeInteractions } from '@src/main/ipc/routes/interactions'
import type { WindowConnection } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { interactions } from '@src/shared/contract/interactions'
import { interactionEventIdSchema, interactionIdSchema } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { routeHarness } from '@tests/support/route-harness'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakePage } from '@tests/fakes/connection'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { memoryInteractionStore } from '@tests/fakes/interaction-store'
import { sid } from '@tests/fakes/session-id'

const ENV = '/projekt'
const here = fakePage(1)
const elsewhere = fakePage(2)

interface Places {
  /** Die Umgebung je Fenster; ohne: `here` in ENV, `elsewhere` in /anders. */
  windows?: Record<string, string>
  system?: 'linux' | 'win32'
}

async function setup(cwd = ENV, { windows, system = 'linux' }: Places = {}) {
  const controller = createStoredController(
    {
      now: () => 0,
      newId: () => v.parse(interactionIdSchema, 'i1'),
      newEventId: () => v.parse(interactionEventIdSchema, 'c1')
    },
    memoryInteractionStore(() => 0).store
  )
  const host = fakeBrowserHost()
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host,
    newInstance: () => 'g1'
  })
  const caller = { environmentId: cwd, principal: 'claude', sessionId: sid('s1'), runId: 'r1' }
  const input = {
    requestKey: 'k1',
    title: 'Navigation',
    content: {
      type: 'custom',
      package: 'fragen',
      question: {
        id: 'layout',
        options: [
          { id: 'side', label: 'Seitenleiste' },
          { id: 'top', label: 'Kopfleiste' }
        ]
      }
    }
  }
  const request = v.parse(interactionRequestSchema, { tool: 'create_interaction', input })
  await controller.call(caller, request, new AbortController().signal)
  const route = routeHarness<WindowConnection>((router) =>
    routeInteractions(router, {
      interactionFrame: frame,
      registry: {
        environmentOf: (sender: Pick<WindowConnection, 'id'>) => {
          const path = windows?.[sender.id] ?? (sender.id === here.id ? ENV : '/anders')
          return { path: absolutePath(path), id: String(sender.id) }
        }
      } as never,
      worktrees: { rootsOf: (path) => (path === ENV ? ['/wt/feature-a'] : []) },
      platform: { id: system }
    })
  )
  return { route, frame, host }
}

describe('Routen des App-Rahmens', () => {
  it('liefert die Fragen der Umgebung des Fensters', async () => {
    const { route } = await setup()
    expect(await route.call(interactions.items, undefined, here)).toMatchObject([
      { interactionId: 'i1', title: 'Navigation', state: 'pending', question: { id: 'layout' } }
    ])
    expect(await route.call(interactions.items, undefined, elsewhere)).toEqual([])
  })

  it('öffnet, platziert und sendet nur für eine Frage der eigenen Umgebung', async () => {
    const { route, frame, host } = await setup()
    expect(await route.call(interactions.open, { interactionId: 'i1' }, elsewhere)).toEqual({ reason: 'unauthorized' })
    expect(await route.call(interactions.open, { interactionId: 'i1' }, here)).toEqual({ tabId: 'g1' })
    route.send(
      interactions.reportBounds,
      { interactionId: 'i1', generation: 1, rect: { x: 0, y: 0, width: 10, height: 10 } },
      here
    )
    expect(host.placements('g1')).toHaveLength(1)
    frame.propose('g1', { kind: 'selection', questionId: 'layout', optionIds: ['top'] })
    const action = { interactionId: 'i1', action: 'send', version: 1, eventId: 'k-1', optionId: 'top' } as const
    expect(await route.call(interactions.send, action, elsewhere)).toEqual({ reason: 'unauthorized' })
    expect(await route.call(interactions.send, action, here)).toMatchObject({
      sent: { kind: 'answer', optionId: 'top', delivery: 'stored' }
    })
    route.send(interactions.close, { interactionId: 'i1' }, here)
    await Promise.resolve()
    expect(host.tabs()).toEqual([])
  })

  it('zählt Fragen aus einem Worktree der Umgebung dazu', async () => {
    const { route } = await setup('/wt/feature-a')
    expect(await route.call(interactions.items, undefined, here)).toMatchObject([{ interactionId: 'i1' }])
    expect(await route.call(interactions.open, { interactionId: 'i1' }, here)).toEqual({ tabId: 'g1' })
    expect(await route.call(interactions.items, undefined, elsewhere)).toEqual([])
  })

  it('trennt verschachtelte Umgebungen: Fragen von C:/x/sub erscheinen nicht im Fenster von C:/x', async () => {
    const outer = await setup('/projekt/sub')
    expect(await outer.route.call(interactions.items, undefined, here)).toEqual([])
    expect(await outer.route.call(interactions.open, { interactionId: 'i1' }, here)).toEqual({ reason: 'unauthorized' })
    const windows = { [here.id]: 'C:/x', [elsewhere.id]: 'C:/x/sub' }
    const nested = await setup('C:/x/sub', { windows, system: 'win32' })
    expect(await nested.route.call(interactions.items, undefined, here)).toEqual([])
    expect(await nested.route.call(interactions.items, undefined, elsewhere)).toMatchObject([{ interactionId: 'i1' }])
    const spelled = await setup('c:\\X', { windows, system: 'win32' })
    expect(await spelled.route.call(interactions.items, undefined, here)).toMatchObject([{ interactionId: 'i1' }])
    expect(await spelled.route.call(interactions.items, undefined, elsewhere)).toEqual([])
  })
})
