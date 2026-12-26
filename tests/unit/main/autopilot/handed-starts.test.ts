/** Der Start aus einem übergebenen Pull Request neben den eigenen des Ordners (remote-control/24): nie zweimal dasselbe Ticket. */
import { expect, it, vi } from 'vitest'
import { folderStarts } from '@src/main/autopilot/folder-starts'
import { handedStart } from '@src/main/autopilot/handed-starts'
import type { UnattendedStartOutcome } from '@src/shared/autopilot/unattended-start'
import type { AutopilotRun } from '@src/shared/autopilot/runs'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/repo')
const path = '.scratch/f/issues/01-t.md'

const started = { sessionId: sid('s'), worktree: '/wt' }

function setup() {
  const startsOf = folderStarts((folder) => folder)
  const runs: AutopilotRun[] = []
  const dispose = vi.fn()
  const claimTicket = vi.fn((): { dispose(): void } | { reason: 'claimed' } => ({ dispose }))
  let finish = (_outcome: UnattendedStartOutcome) => {}
  const start = vi.fn(() => new Promise<UnattendedStartOutcome>((resolve) => (finish = resolve)))
  const deps = { claimTicket, now: () => 0, start, runs: { runs: () => runs } }
  const begin = handedStart(deps as never, startsOf)
  return {
    begin: () => begin(root, path, {} as never),
    startsOf,
    runs,
    dispose,
    claimTicket,
    start,
    done: () => finish(started)
  }
}

it('belegt einen Platz, bis der Start endet, und beginnt solange nicht noch einmal', async () => {
  const { begin, startsOf, start, done, dispose } = setup()
  const first = begin()
  expect([...startsOf(root).starting]).toEqual([path])
  expect(await begin()).toEqual({ reason: 'workflow' })
  done()
  expect(await first).toEqual(started)
  expect([startsOf(root).starting.size, dispose.mock.calls.length, start.mock.calls.length]).toEqual([0, 1, 1])
})

it('beginnt nichts, was hier schon läuft oder ein Workflow hält', async () => {
  const { begin, runs, claimTicket, start } = setup()
  runs.push({ ticket: path, result: 'running' } as AutopilotRun)
  expect(await begin()).toEqual({ reason: 'workflow' })
  runs.length = 0
  claimTicket.mockReturnValue({ reason: 'claimed' })
  expect(await begin()).toEqual({ reason: 'workflow' })
  expect(start).not.toHaveBeenCalled()
})
