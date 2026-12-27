// Ticket 52: Prüfung und Auftrag einer Architekturansicht gelten nur für Fragen der Umgebung des Fensters, geprüft am
// Vertrag. Eine fremde Frage ist `unauthorized`, ohne dass der Dienst sie sieht.
import { describe, expect, it, vi } from 'vitest'
import type { ArchitectureOrder } from '@src/main/interaction-frame'
import { routeInteractionArchitecture } from '@src/main/ipc/routes/interaction-architecture'
import type { WindowConnection } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { interactionArchitecture } from '@src/shared/contract/interaction-architecture'
import type { Interaction } from '@src/shared/interactions/interaction'
import { refuse } from '@src/shared/interactions/reasons'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { opened, owner } from '../../../shared/interactions/interactions.testutil'

const here = fakePage(1)
const elsewhere = fakePage(2)
// Ein Fenster derselben Umgebung, das die Frage vorher zeigte (Ticket 09/2).
const stale = fakePage(3)

function setup() {
  const mine = { ...opened(undefined, 'i1'), owner: { ...owner, environmentId: '/projekt' } }
  const foreign = { ...opened(undefined, 'i2'), owner: { ...owner, environmentId: '/anders' } }
  const interactions: Record<string, Interaction> = { i1: mine, i2: foreign }
  const paths: Record<string, string> = { [here.id]: '/projekt', [elsewhere.id]: '/anders', [stale.id]: '/projekt' }
  const order: ArchitectureOrder = {
    review: vi.fn(() => ({
      version: 1,
      evidence: { modelRevision: 'r1', elements: [{ id: 'a', state: 'assumption' as const }] },
      findings: [{ id: 'assumption.a', kind: 'assumption' as const, target: 'a' }]
    })),
    preview: vi.fn(() => ({ reason: 'conflict' as const, path: '/version' })),
    confirm: vi.fn(() => ({ eventId: 'e1', sent: true }))
  }
  const route = routeHarness<WindowConnection>((router) =>
    routeInteractionArchitecture(router, {
      order,
      frame: {
        claimBlock: () => undefined,
        shownTo: (shower: Pick<WindowConnection, 'id'>, id: string, version: number) =>
          shower.id !== here.id ? refuse('unauthorized') : version !== 1 ? refuse('conflict') : interactions[id]!
      },
      registry: {
        environmentOf: (sender: Pick<WindowConnection, 'id'>) => {
          const path = paths[sender.id]
          return path ? { path: absolutePath(path), id: String(sender.id) } : undefined
        }
      } as never,
      interactionOf: (id) => interactions[id],
      platform: { id: 'linux' }
    })
  )
  return { route, order, mine }
}

const input = {
  interactionId: 'i1',
  version: 1,
  eventId: 'e1',
  viewId: 'context',
  picks: [{ id: 'assumption.a', note: 'Zuerst' }],
  text: 'Bitte prüfen'
}

describe('Routen der Architekturprüfung', () => {
  it('reicht Prüfung, Vorschau und Bestätigung für eine Frage der Umgebung weiter', async () => {
    const { route, order, mine } = setup()
    expect(await route.call(interactionArchitecture.review, { interactionId: 'i1' }, here)).toMatchObject({
      version: 1,
      findings: [{ id: 'assumption.a' }]
    })
    expect(order.review).toHaveBeenCalledWith(mine)
    expect(await route.call(interactionArchitecture.orderPreview, input, here)).toEqual({
      reason: 'conflict',
      path: '/version'
    })
    expect(await route.call(interactionArchitecture.order, input, here)).toEqual({ eventId: 'e1', sent: true })
    const { interactionId: _id, ...rest } = input
    expect(order.confirm).toHaveBeenCalledWith(mine, rest)
  })

  it('eine Frage einer anderen Umgebung ist unauthorized, ohne den Dienst zu fragen', async () => {
    const { route, order } = setup()
    expect(await route.call(interactionArchitecture.review, { interactionId: 'i2' }, here)).toEqual({
      reason: 'unauthorized'
    })
    expect(await route.call(interactionArchitecture.order, { ...input, interactionId: 'i2' }, here)).toEqual({
      reason: 'unauthorized'
    })
    expect(order.review).not.toHaveBeenCalled()
    expect(order.confirm).not.toHaveBeenCalled()
  })

  it('bestätigt nur aus dem Fenster, das die Frage in dieser Fassung zeigt', async () => {
    const { route, order } = setup()
    expect(await route.call(interactionArchitecture.order, input, stale)).toEqual({ reason: 'unauthorized' })
    expect(await route.call(interactionArchitecture.order, { ...input, version: 2 }, here)).toEqual({
      reason: 'conflict'
    })
    expect(order.confirm).not.toHaveBeenCalled()
  })
})
