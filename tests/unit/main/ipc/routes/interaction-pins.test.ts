// Ticket 23 (Q59, Q69): Anheften und Lösen gelten nur für Interaktionen der Umgebung des Fensters (mit Worktrees),
// geprüft am Vertrag; sie landen in den App-Daten und melden die Änderung.
import { describe, expect, it, vi } from 'vitest'
import { createInteractionPins } from '@src/main/interaction-frame'
import { routeInteractionPins } from '@src/main/ipc/routes/interaction-pins'
import { APP_FILES } from '@src/main/ports/app-data'
import type { WindowConnection } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { interactionPins } from '@src/shared/contract/interaction-pins'
import type { Interaction } from '@src/shared/interactions/interaction'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { opened, owner } from '../../../shared/interactions/interactions.testutil'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const here = fakePage(1)
const elsewhere = fakePage(2)

function setup() {
  const { appData, files } = memoryAppData()
  const inWorktree = { ...opened(undefined, 'i1'), owner: { ...owner, environmentId: '/wt/projekt-a' } }
  const foreign = { ...opened(undefined, 'i2'), owner: { ...owner, environmentId: '/anders' } }
  const interactions: Interaction[] = [inWorktree, foreign]
  const paths: Record<string, string> = { [here.id]: '/projekt', [elsewhere.id]: '/anders' }
  const changed = vi.fn()
  const route = routeHarness<WindowConnection>((router) =>
    routeInteractionPins(router, {
      pins: createInteractionPins(interactionProfileOf(appData).pins),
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

describe('Routen der angehefteten Interaktionen (Ticket 23)', () => {
  it('heftet eine Interaktion der Umgebung an, macht sie zum Werkzeug und löst sie', async () => {
    const { route, files, changed } = setup()
    expect(await route.call(interactionPins.set, { interactionId: 'i1', kind: 'favorite' }, here)).toEqual({
      interactionId: 'i1',
      kind: 'favorite'
    })
    expect(await route.call(interactionPins.set, { interactionId: 'i1', kind: 'tool' }, here)).toEqual({
      interactionId: 'i1',
      kind: 'tool'
    })
    expect(await route.call(interactionPins.list, undefined, here)).toEqual([{ interactionId: 'i1', kind: 'tool' }])
    expect(files.get(APP_FILES.interactionPins)).toEqual({ i1: { kind: 'tool' } })
    expect(await route.call(interactionPins.set, { interactionId: 'i1' }, here)).toEqual({ interactionId: 'i1' })
    expect(await route.call(interactionPins.list, undefined, here)).toEqual([])
    expect(changed).toHaveBeenCalledTimes(3)
  })

  it('eine Interaktion einer anderen Umgebung ist unauthorized und bleibt unsichtbar', async () => {
    const { route, files, changed } = setup()
    expect(await route.call(interactionPins.set, { interactionId: 'i2', kind: 'favorite' }, here)).toEqual({
      reason: 'unauthorized'
    })
    expect(await route.call(interactionPins.set, { interactionId: 'i1', kind: 'favorite' }, elsewhere)).toEqual({
      reason: 'unauthorized'
    })
    expect(files.has(APP_FILES.interactionPins)).toBe(false)
    expect(changed).not.toHaveBeenCalled()
    await route.call(interactionPins.set, { interactionId: 'i1', kind: 'favorite' }, here)
    expect(await route.call(interactionPins.list, undefined, elsewhere)).toEqual([])
  })
})
