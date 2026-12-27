import { describe, expect, it } from 'vitest'
import type { AccountNeed } from '@src/shared/autopilot/account-wait'
import { ENV, path, settled, started, ticket, world } from './watcher-world'

/** Das Konto des Autopiloten braucht den Nutzer (mehrere-konten/04, 08): warten statt Tickets verbrauchen. */

const NEEDS: AccountNeed[] = ['signed-out', 'account-missing', 'account-duplicate', 'account-unreachable']
const CHECK = 5 * 60_000
type World = ReturnType<typeof world>
const last = (w: World) => w.published.at(-1)!
const alarms = (w: World) => w.wakes.filter(({ ms, cancelled }) => ms === CHECK && !cancelled)

async function waiting(need: AccountNeed = 'signed-out', concurrency = 1) {
  const w = world()
  w.board.tickets = ['01', '02', '03', '04'].map((number) => ticket(number))
  w.accountNeed.mockResolvedValue(need)
  w.configure({ on: true, concurrency })
  w.open()
  await settled()
  return w
}

describe('Der Autopilot und ein Konto, das den Nutzer braucht', () => {
  it.each(NEEDS)('wartet bei %s mit dem Grund, ohne ein Ticket zu verbrauchen oder anzuhalten', async (need) => {
    const w = await waiting(need, 4)
    w.refresh()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
    expect(last(w)).toMatchObject({ on: true, account: need, stuck: [], runs: [], starting: [] })
    expect(last(w).paused).toBeUndefined()
    expect(last(w).pickable).toHaveLength(4)
    // Vier Starts zugleich, eine Frage; danach nur der Wecker.
    expect(w.accountNeed).toHaveBeenCalledTimes(1)
    expect(alarms(w)).toHaveLength(1)
  })

  it('macht nach der Anmeldung von selbst weiter', async () => {
    const w = await waiting()
    w.accountNeed.mockResolvedValue(undefined)
    w.autopilot.accountsChanged()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(last(w).account).toBeUndefined()
    expect(alarms(w)).toEqual([])
  })

  it('fragt sonst alle fünf Minuten nach und nennt einen neuen Grund', async () => {
    const w = await waiting()
    w.accountNeed.mockResolvedValue('account-unreachable')
    alarms(w)[0]!.run()
    await settled()
    expect(last(w).account).toBe('account-unreachable')
    expect(w.start).not.toHaveBeenCalled()
    w.accountNeed.mockResolvedValue(undefined)
    alarms(w)[0]!.run()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('prüft nach einem Neustart neu und startet mit einem brauchbaren Konto sofort', async () => {
    const first = await waiting()
    first.close()
    expect(alarms(first)).toEqual([])
    const w = world(first.appData)
    w.board.tickets = first.board.tickets
    w.open()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('zählt auch eine Ablehnung erst beim Start nicht als Fehlstart', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.accountNeed.mockResolvedValue('signed-out')
    w.pending.pop()!.finish({ reason: 'start-failed', failure: 'signed-out' })
    await settled()
    expect(last(w)).toMatchObject({ account: 'signed-out', stuck: [], runs: [] })
    w.accountNeed.mockResolvedValue(undefined)
    w.autopilot.accountsChanged()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('01')])
  })

  it('fragt ausgeschaltet nicht weiter', async () => {
    const w = await waiting()
    w.configure({ on: false })
    await settled()
    const asked = w.accountNeed.mock.calls.length
    alarms(w).forEach(({ run }) => run())
    w.autopilot.accountsChanged()
    await settled()
    expect(w.accountNeed).toHaveBeenCalledTimes(asked)
    expect(last(w).account).toBeUndefined()
  })

  it('startet auf „Erneut starten“ ohne Vorprüfung; der Grund steht am Ticket', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.open()
    await settled()
    const retry = w.autopilot.retry(ENV, path('01'))
    await settled()
    w.pending.pop()!.finish({ reason: 'start-failed', failure: 'signed-out' })
    expect(await retry).toEqual({ reason: 'start-failed' })
    await settled()
    w.dialog(true)
    await settled()
    expect(last(w).stuck).toMatchObject([{ ticket: path('01'), failed: { failure: 'signed-out' } }])
  })
})
