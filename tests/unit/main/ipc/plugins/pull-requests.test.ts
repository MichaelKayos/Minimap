// Der Haupt-Teil der Pull Requests an seiner Route (native-pull-requests): was `personal` in welcher Umgebung tut.
// Die Arbeitskopie selbst mit echtem Git prüft tests/unit/main/pull-requests/personal.test.ts.
import { expect, it, vi } from 'vitest'
import { pullRequestsMain } from '@src/main/ipc/plugins/pull-requests'
import { absolutePath } from '@src/shared/brands'
import { pullRequests } from '@src/shared/contract/pull-requests'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { startSwitched } from '@tests/support/switched-plugins'

function setUp(environment: { sandbox?: true } | null) {
  /** Der einzige Weg, auf dem eine persönliche Arbeitskopie entsteht. */
  const once = vi.fn(async () => ({ reason: 'busy' as const }))
  const core = {
    git: {},
    settings: { get: vi.fn(), onSet: () => () => undefined },
    files: {},
    prProfile: {},
    workflows: {},
    workContexts: { projectId: async () => ({ value: 'projekt' }) },
    board: {},
    boardConfig: {},
    ports: { pullRequestGit: {}, prPersonalGit: { once } },
    autopilot: { touch: vi.fn() },
    registry: { environmentOf: () => environment && { path: absolutePath('/box'), name: 'box', ...environment } }
  }
  const { call } = routeHarness(
    (router) => void startSwitched([pullRequestsMain], router, core as never, { error: vi.fn() })
  )
  return { once, personal: () => call(pullRequests.personal, undefined, fakePage(1)) }
}

it('richtet in einem Projekt die persönliche Arbeitskopie ein', async () => {
  const { once, personal } = setUp({})
  expect(await personal()).toEqual({ reason: 'busy' })
  expect(once).toHaveBeenCalledExactlyOnceWith('workspace:projekt', expect.any(Function))
})

it.each([
  ['in einer Sandbox', { sandbox: true as const }, 'unsupported'],
  ['ohne Umgebung', null, 'unavailable']
])('richtet %s keine ein (ADR 0048)', async (_name, environment, reason) => {
  const { once, personal } = setUp(environment)
  expect(await personal()).toEqual({ reason })
  expect(once).not.toHaveBeenCalled()
})
