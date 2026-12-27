import { describe, expect, it, vi } from 'vitest'
import { SETTLE_MS } from '@src/shared/autopilot/watch'
import type { TicketClaims } from '@src/main/ports/ticket-claims'
import { ENV, path, settled, started, ticket, world } from './watcher-world'

/** Der Wächter fragt vor jedem Start den Anschluss, der Tickets reserviert (workflows/28). */

function claimed(held: string[] = []) {
  const w = world()
  const dispose = vi.fn()
  const claim = vi.fn((_root: string, one: string): ReturnType<TicketClaims['claim']> =>
    held.includes(one) ? { reason: 'held' } : { dispose }
  )
  w.deps.claimTicket = claim
  return { w, claim, dispose, held }
}

describe('Reservierung des Tickets vor dem Start', () => {
  it('startet ein gehaltenes Ticket nicht, nennt den Grund und holt das nächste', async () => {
    const { w } = claimed([path('01')])
    w.board.tickets = [ticket('01'), ticket('02')]
    w.configure({ on: true })
    w.open()
    await settled()
    expect(started(w.start)).toEqual([path('02')])
    expect(w.published.at(-1)).toMatchObject({
      held: [{ ticket: path('01'), reason: 'workflow' }],
      pickable: [],
      stuck: [],
      runs: []
    })
    expect(w.deps.store.memory(ENV)).toEqual({ streak: 0, failures: [] })
  })

  it('nennt ein nicht lesbares Laufjournal mit eigenem Grund, auch bei „Erneut starten“', async () => {
    const { w, claim } = claimed()
    claim.mockReturnValue({ reason: 'journal' })
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    expect(started(w.start)).toEqual([])
    expect(w.published.at(-1)).toMatchObject({ held: [{ ticket: path('01'), reason: 'journal' }], pickable: [] })
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'journal' })
  })

  it('fragt nach Ablauf der Frist neu, nicht bei jeder Lesung, und startet, wenn das Ticket frei ist', async () => {
    const { w, claim, held } = claimed([path('01')])
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.refresh()
    await settled()
    expect(claim).toHaveBeenCalledTimes(1)
    const wake = w.wakes.findLast(({ cancelled }) => !cancelled)
    expect(wake?.ms).toBe(SETTLE_MS)
    held.length = 0
    w.tick(SETTLE_MS)
    wake?.run()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(w.published.at(-1)).toMatchObject({ held: [], starting: [path('01')] })
  })

  it.each(['gelungen', 'gescheitert'] as const)('gibt das Ticket erst nach dem Start frei: %s', async (end) => {
    const { w, dispose } = claimed()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    expect(dispose).not.toHaveBeenCalled()
    // Beim Freigeben steht der Lauf schon im Verlauf: Dazwischen hält ihn sonst niemand.
    let runsAtRelease = 0
    dispose.mockImplementation(() => (runsAtRelease = w.deps.runs.runs(ENV).length))
    if (end === 'gelungen') w.succeed('01')
    else w.fail('01')
    await settled()
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(runsAtRelease).toBe(1)
  })

  it('„Erneut starten“ nennt den Workflow als Grund', async () => {
    const { w, held } = claimed()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01')
    await settled()
    held.push(path('01'))
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'workflow' })
    expect(started(w.start)).toEqual([path('01')])
    // Der Fehlstart bleibt der Grund, der oben steht.
    expect(w.published.at(-1)).toMatchObject({ held: [], stuck: [{ ticket: path('01') }] })
  })
})
