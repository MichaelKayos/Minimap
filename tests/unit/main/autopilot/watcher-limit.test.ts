import { describe, expect, it } from 'vitest'
import { memoryAppData } from '@tests/fakes/app-data'
import { ENV, path, settled, started, ticket, world } from './watcher-world'

/** Das Konto des Autopiloten am Limit (mehrere-konten/10, Q5, Q14). Die Uhr der Welt beginnt bei 1000. */

const HOUR = 60 * 60_000
const reached = (at: number, until?: number) => ({ limit: until === undefined ? {} : { until }, at })
type World = ReturnType<typeof world>

async function limited(until?: number, appData = memoryAppData().appData) {
  const w = world(appData)
  w.board.tickets = [ticket('01'), ticket('02')]
  w.account.reached = reached(900, until)
  w.configure({ on: true })
  w.open()
  await settled()
  return w
}
const last = (w: World) => w.published.at(-1)!
/** Löst den jüngsten Wecker aus, der noch gilt. */
async function ring(w: World) {
  w.wakes.findLast(({ cancelled }) => !cancelled)?.run()
  await settled()
}

describe('Der Autopilot am Limit seines Kontos', () => {
  it('startet nichts, nennt den Zeitpunkt und macht danach von selbst im selben Konto weiter', async () => {
    const w = await limited(1_000 + HOUR)
    expect(w.start).not.toHaveBeenCalled()
    expect(last(w)).toMatchObject({ on: true, limit: { until: 1_000 + HOUR } })
    // Nur der gespeicherte Zeitpunkt zählt: Vom Konto kommt nichts Neues mehr.
    delete w.account.reached
    w.tick(HOUR - 1)
    const reads = w.reads()
    await ring(w)
    expect(w.reads()).toBe(reads)
    expect(w.start).not.toHaveBeenCalled()
    w.tick(1)
    await ring(w)
    expect(started(w.start)).toEqual([path('01')])
    expect(w.pending[0]!.settings.account).toBeUndefined()
    expect(last(w).limit).toBeUndefined()
  })

  it('merkt nach dem Ruhezustand spätestens eine Minute später, dass der Zeitpunkt vorbei ist', async () => {
    const w = await limited(1_000 + HOUR)
    expect(w.wakes.filter(({ cancelled }) => !cancelled).map(({ ms }) => ms)).toEqual([60_000])
    w.tick(5 * HOUR)
    await ring(w)
    expect(started(w.start)).toEqual([path('01')])
  })

  it('wartet nach einem Neustart weiter und startet nach dem Zeitpunkt sofort', async () => {
    const w = await limited(1_000 + HOUR)
    w.close()
    const again = world(w.appData)
    again.board.tickets = w.board.tickets
    again.open()
    await settled()
    expect(again.start).not.toHaveBeenCalled()
    expect(last(again).limit).toEqual({ until: 1_000 + HOUR })
    again.close()
    const later = world(w.appData)
    later.board.tickets = w.board.tickets
    later.tick(2 * HOUR)
    later.open()
    await settled()
    expect(started(later.start)).toEqual([path('01')])
  })

  it('beachtet einen schon vergangenen Zeitpunkt nicht', async () => {
    const w = await limited(999)
    expect(started(w.start)).toEqual([path('01')])
  })

  it('wartet ohne Zeitpunkt ohne Wecker, auch über einen Neustart, bis der Nutzer fortsetzt', async () => {
    const first = await limited()
    expect(first.wakes.filter(({ cancelled }) => !cancelled)).toEqual([])
    first.close()
    const w = world(first.appData)
    w.board.tickets = first.board.tickets
    w.tick(1_000 * HOUR)
    w.open()
    w.refresh()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
    expect(last(w).limit).toEqual({})
    // Dasselbe Limit hält danach nicht noch einmal an.
    w.account.reached = reached(900)
    w.autopilot.resume(ENV)
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(last(w).limit).toBeUndefined()
  })

  it('startet nichts, solange Minimap das Kontingent gerade liest', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.account.reading = true
    w.configure({ on: true })
    w.open()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
    w.account.reading = false
    w.autopilot.limitsChanged()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('gilt nicht für ein anderes Konto', async () => {
    const w = await limited()
    delete w.account.reached
    w.account.instance = 'claude:b'
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })
})

describe('Ein Ticket, das ans Limit läuft', () => {
  it('startet nicht erneut; der Autopilot wartet, statt das nächste Ticket zu verbrauchen', async () => {
    const w = world()
    w.board.tickets = [ticket('01'), ticket('02')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.pending.pop()!.finish({ reason: 'start-failed', failure: 'rate-limited' })
    await settled()
    w.tick(HOUR)
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(last(w)).toMatchObject({
      limit: {},
      stuck: [{ ticket: path('01'), failed: { failure: 'rate-limited' } }]
    })
    w.autopilot.resume(ENV)
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('02')])
  })

  it('bleibt ohne Fehlstart abholbar, wenn das Limit während der Vorbereitung kommt', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.account.reached = reached(1_000, 1_000 + HOUR)
    expect(await w.pending[0]!.settings.selection!.eligible()).toBe(false)
    w.pending.pop()!.finish({ reason: 'start-failed', failure: 'invalid-input' })
    await settled()
    expect(last(w)).toMatchObject({ limit: { until: 1_000 + HOUR }, stuck: [], runs: [] })
    delete w.account.reached
    w.tick(HOUR)
    await ring(w)
    expect(started(w.start)).toEqual([path('01'), path('01')])
  })
})
