import { expect, it, vi } from 'vitest'
import { DEFAULT_FETCH_MINUTES } from '@src/shared/autopilot/config'
import { ENV, path, settled, started, ticket, world } from './watcher-world'

it('holt vor jedem Ticket, bleibt offline stehen und prüft das Board nach dem Holen erneut', async () => {
  const w = world()
  w.board.tickets = [ticket('01')]
  const sync = vi.fn(async () => ({ problem: 'offline' as const }))
  w.deps.sync = sync
  w.configure({ on: true })
  w.open()
  await settled()
  expect(w.start).not.toHaveBeenCalled()
  expect(w.autopilot.stateOf(ENV).syncProblem).toBe('offline')
  w.deps.sync = async () => {
    w.board.tickets = [ticket('02')]
    return { remote: 'origin' }
  }
  w.refresh()
  await settled()
  expect(started(w.start)).toEqual([path('02')])
})

it('holt auch ohne Ticket nur im eingeschalteten Intervall und beendet den Wecker', async () => {
  const w = world()
  const sync = vi.fn(async () => ({}))
  w.deps.sync = sync
  w.configure({ on: true, fetchMinutes: DEFAULT_FETCH_MINUTES })
  w.open()
  await settled()
  expect(sync).not.toHaveBeenCalled()
  const due = w.wakes.find((one) => !one.cancelled)!
  expect(due.ms).toBe(300000)
  w.tick(due.ms)
  due.run()
  await settled()
  expect(sync).toHaveBeenCalledOnce()
  w.configure({ on: false, fetchMinutes: 5 })
  await settled()
  expect(w.wakes.at(-1)?.cancelled).toBe(true)
})
