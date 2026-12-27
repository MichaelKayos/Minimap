/** Der Text eines Labels im Auftrag (workflows/74): Labels anlegen und setzen kann, wer im Repository mitarbeitet. */
import { describe, expect, it, vi } from 'vitest'
import { labels, pull } from '@tests/fakes/watched-pulls'
import { setUp } from './harness'

/** Ein Autopilot, der auf jedes Label hört und es in den Auftrag setzt. */
async function labeled(name: string) {
  const app = await setUp({
    on: { where: {}, inputs: { pr: 'label' } },
    step: { prompt: 'Bearbeite das Label {{start.pr}}' }
  })
  await app.read(pull(2, { labels: labels(name) }))
  return app
}

describe('Das Label im Auftrag', () => {
  it.each(['$(id)', 'a`id`', 'a; id', 'a | id', 'a && id', 'a > b', "a' b", 'a "b', '%PATH%', 'a” b', 'a\u00a0b'])(
    'sendet nichts mit %j und nennt den Grund',
    async (name) => {
      const { runs, tick, start } = await labeled(name)
      await vi.waitFor(() =>
        expect(runs()[0]?.checkpoints.at(-1)).toMatchObject({ blockedBy: 'event-text', state: { status: 'blocked' } })
      )
      await tick()
      expect(start).not.toHaveBeenCalled()
    }
  )

  it.each(['good first issue', 'type: bug', 'area/überblick', 'prio #1, v1.2+', 'ready-for-dev'])(
    'sendet den Auftrag mit %j',
    async (name) => {
      const { start } = await labeled(name)
      await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
      expect(JSON.stringify(start.mock.calls[0])).toContain(name)
    }
  )
})
