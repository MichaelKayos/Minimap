/** Die Erweiterung geht aus, während dasselbe Ereignis bei zwei Autopiloten wartet (workflows/74). */
import { expect, it, vi } from 'vitest'
import { chain, dev, only } from './chain-harness'
import { pull } from '@tests/fakes/watched-pulls'

it('startet auch der zweite Autopilot nichts mehr, nachdem der erste mit dem Ereignis lief', async () => {
  const two = [...only('implement'), ...only('implement').map((one) => ({ ...one, id: 'zwei' }))]
  const { world, app, read, sent, cancel, tick, runs } = await chain({ definitions: two, pulls: [pull(2)] })
  // Beide warten auf das Fenster; dann startet nur der erste, denn beide schreiben am selben Pull Request.
  world.loading = true
  await read(pull(2, { labels: dev }))
  world.loading = false
  await sent('implement', 1)
  const waiting = () => {
    const status = app.monitor.triggers.status()
    return 'reason' in status ? undefined : status.entries.find(({ id }) => id === 'zwei')?.queued
  }
  expect(waiting()).toBe(1)
  world.accepting = false
  await cancel()
  await tick()
  await vi.waitFor(() => expect(waiting()).toBe(0))
  expect(runs()).toHaveLength(1)
})
