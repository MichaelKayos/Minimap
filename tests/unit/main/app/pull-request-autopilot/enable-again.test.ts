/** Nach einer Pause wieder einschalten (workflows/74): Was wartete, geht weiter, und der Kreis zählt von vorn. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setUp } from './harness'

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'] }))
afterEach(() => void vi.useRealTimers())

const MINUTE = 60_000

/** Drei Läufe am selben Pull Request, dann setzt der vierte Anlass mit `loop` aus. */
async function looped() {
  const context = await setUp()
  const { label, runs, cancel, row, tick, app, input } = context
  async function round() {
    await label(2)
    await tick()
    await cancel(runs().findIndex((run) => run.checkpoints.at(-1)?.state.status !== 'cancelled'))
  }
  for (let count = 0; count < 3; count++) await round()
  await label(2)
  expect(row()).toMatchObject({ status: 'paused', reason: 'loop' })
  vi.setSystemTime(Date.now() + MINUTE)
  return { ...context, round, enable: () => app.monitor.triggers.activate(input) }
}

it('startet, was bei der Pause wartete, und zählt für loop nur Läufe seit dem Einschalten', async () => {
  const { enable, tick, runs, row, cancel, round } = await looped()
  expect(await enable()).toEqual({ ok: true })
  await tick()
  expect(runs()).toHaveLength(4)
  await cancel(runs().findIndex((run) => run.checkpoints.at(-1)?.state.status !== 'cancelled'))
  await round()
  await round()
  expect(runs()).toHaveLength(6)
  expect(row()).toMatchObject({ status: 'active' })
})

it('verwirft das Wartende nur mit dem Ausschalten', async () => {
  const { enable, tick, runs, app, input } = await looped()
  expect(await app.monitor.triggers.deactivate(input.plan.file)).toEqual({ ok: true })
  expect(await enable()).toEqual({ ok: true })
  await tick()
  expect(runs()).toHaveLength(3)
})
