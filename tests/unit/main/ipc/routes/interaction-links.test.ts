// Ticket 19 (Q44): Verknüpfungen von Hand gelten nur für Interaktionen der Umgebung des Fensters (mit Worktrees),
// geprüft am Vertrag; sie landen in den App-Daten und melden die Änderung.
import { describe, expect, it, vi } from 'vitest'
import { createManualLinks } from '@src/main/interaction-frame'
import { routeInteractionLinks } from '@src/main/ipc/routes/interaction-links'
import { APP_FILES } from '@src/main/ports/app-data'
import type { WindowConnection } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { interactionLinks } from '@src/shared/contract/interaction-links'
import type { Interaction } from '@src/shared/interactions/interaction'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { opened, owner } from '../../../shared/interactions/interactions.testutil'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const here = fakePage(1)
const elsewhere = fakePage(2)
const ticket = { kind: 'ticket', path: '.scratch/board/issues/19-projekt.md' } as const

function setup() {
  const { appData, files } = memoryAppData()
  const inWorktree = { ...opened(undefined, 'i1'), owner: { ...owner, environmentId: '/wt/projekt-a' } }
  const foreign = { ...opened(undefined, 'i2'), owner: { ...owner, environmentId: '/anders' } }
  const interactions: Interaction[] = [inWorktree, foreign]
  const paths: Record<string, string> = { [here.id]: '/projekt', [elsewhere.id]: '/anders' }
  const changed = vi.fn()
  const route = routeHarness<WindowConnection>((router) =>
    routeInteractionLinks(router, {
      links: createManualLinks(interactionProfileOf(appData).links),
      registry: {
        environmentOf: (sender: Pick<WindowConnection, 'id'>) => {
          const path = paths[sender.id]
          return path ? { path: absolutePath(path), id: String(sender.id) } : undefined
        }
      } as never,
      interactions: () => interactions,
      worktrees: { rootsOf: (path) => (path === '/projekt' ? ['/wt/projekt-a'] : []) },
      platform: { id: 'linux' },
      changed
    })
  )
  return { route, files, changed }
}

describe('Routen der Verknüpfungen', () => {
  it('verknüpft eine Interaktion der Umgebung (auch aus ihrem Worktree) und meldet es', async () => {
    const { route, files, changed } = setup()
    const set = { interactionId: 'i1', target: ticket, linked: true }
    expect(await route.call(interactionLinks.set, set, here)).toEqual({ interactionId: 'i1', targets: [ticket] })
    expect(changed).toHaveBeenCalledOnce()
    expect(await route.call(interactionLinks.list, undefined, here)).toEqual([
      { interactionId: 'i1', targets: [ticket] }
    ])
    expect(files.get(APP_FILES.interactionLinks)).toEqual({ i1: [ticket] })
    expect(await route.call(interactionLinks.set, { ...set, linked: false }, here)).toEqual({
      interactionId: 'i1',
      targets: []
    })
    expect(await route.call(interactionLinks.list, undefined, here)).toEqual([])
  })

  it('eine Interaktion einer anderen Umgebung ist unauthorized und bleibt unsichtbar', async () => {
    const { route, files, changed } = setup()
    const set = { interactionId: 'i2', target: ticket, linked: true }
    expect(await route.call(interactionLinks.set, set, here)).toEqual({ reason: 'unauthorized' })
    expect(await route.call(interactionLinks.set, { ...set, interactionId: 'i1' }, elsewhere)).toEqual({
      reason: 'unauthorized'
    })
    expect(files.has(APP_FILES.interactionLinks)).toBe(false)
    expect(changed).not.toHaveBeenCalled()
    await route.call(interactionLinks.set, set, elsewhere)
    expect(await route.call(interactionLinks.list, undefined, here)).toEqual([])
  })
})
