import { describe, expect, it, vi } from 'vitest'
import { createRunsStore } from '@src/main/adapters/app-data/runs-store'
import { SETTLE_MS } from '@src/shared/autopilot/watch'
import { ENV, path, settled, started, ticket, world, worktreeOf } from './watcher-world'

describe('Wiederaufnahme nach Neustart (Q10, Q13)', () => {
  it('macht mit gespeichertem Schalter weiter', async () => {
    const before = world()
    before.configure({ on: true, concurrency: 2 })
    const after = world(before.appData)
    after.board.tickets = [ticket('01')]
    after.open()
    await settled()
    expect(started(after.start)).toEqual([path('01')])
    expect(after.autopilot.configOf(ENV)).toMatchObject({ on: true, concurrency: 2 })
  })

  it('startet gescheiterte Tickets auch nach dem Neustart nicht selbst, und angehalten bleibt angehalten', async () => {
    const before = world()
    before.board.tickets = ['01', '02', '03', '04'].map((number) => ticket(number))
    before.configure({ on: true })
    before.open()
    for (const number of ['01', '02', '03']) {
      await settled()
      before.fail(number)
    }
    await settled()
    before.close()

    const after = world(before.appData)
    after.board.tickets = before.board.tickets
    after.worktrees.push(...before.worktrees)
    after.open()
    await settled()
    expect(after.start).not.toHaveBeenCalled()
    expect(after.published.at(-1)).toMatchObject({ paused: { reason: 'start-failures' } })
    after.autopilot.resume(ENV)
    await settled()
    expect(started(after.start)).toEqual([path('04')])
  })

  it('startet ein hängengebliebenes Ticket nach dem Neustart nicht neu (Q13)', async () => {
    const w = world()
    w.board.tickets = [ticket('01', { stage: 'build', sessions: ['alt'] }), ticket('02')]
    w.worktrees.push(worktreeOf('01'))
    w.configure({ on: true })
    w.open()
    await settled()
    expect(started(w.start)).toEqual([path('02')])
    expect(w.published.at(-1)!.stuck).toEqual([{ ticket: path('01'), worktree: '/wt/f-01' }])
  })

  it('vergisst einen Fehlstart, sobald der Worktree aufgeräumt ist, und holt das Ticket wieder (Q37)', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01')
    await settled()
    w.tick(1_000)
    w.worktrees.length = 0
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('01')])
  })

  it('scheitert die Frage an Git, gilt der Worktree als vorhanden: Der Fehlstart bleibt, kein zweiter Start (Q84)', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01')
    await settled()
    w.broken.git = true
    w.tick(1_000)
    w.worktrees.length = 0
    w.refresh()
    await settled()
    w.tick(SETTLE_MS * 2)
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(w.published.at(-1)?.stuck.map(({ ticket }) => ticket)).toEqual([path('01')])
  })
})

describe('Blocker nur im Hauptordner (Q50)', () => {
  it('holt ein Ticket erst, wenn sein Blocker im Hauptordner erledigt ist, nicht schon in dessen Worktree', async () => {
    const w = world()
    w.board.tickets = [
      ticket('01', { blockedBy: ['02'] }),
      ticket('02', { stage: 'verify', status: 'resolved', worktree: '/wt/f-02' })
    ]
    w.board.doneInMain = []
    w.configure({ on: true })
    w.open()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
    expect(w.published.at(-1)!.held).toEqual([{ ticket: path('01'), reason: 'blocked' }])
    w.board.doneInMain = [path('02')]
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })
})

describe('Verlauf der Läufe (always-on-agents/07)', () => {
  const runsOf = (w: ReturnType<typeof world>) => createRunsStore(w.appData, { error: vi.fn() }, 'posix').runs(ENV)

  it('trägt einen gelungenen Start als läuft ein und beendet ihn in der Prüfspalte als in Prüfung', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.succeed('01')
    await settled()
    const run = { ticket: path('01'), title: 'T01', sessionId: 's-01', worktree: '/wt/f-01', start: 1_000 }
    const clock = { worked: 0, at: 1_000, working: true }
    expect(runsOf(w)).toEqual([{ ...run, result: 'running', clock }])
    w.tick(500)
    w.board.tickets = w.board.tickets.map((entry) => ({ ...entry, stage: 'verify' }))
    w.refresh()
    await settled()
    expect(runsOf(w)).toEqual([{ ...run, end: 1_500, result: 'in-review', clock }])
    // Die Oberfläche bekommt den Lauf ohne seine Uhr.
    expect(w.published.at(-1)!.runs).toEqual([{ ...run, end: 1_500, result: 'in-review' }])
  })

  it('folgt der Session: braucht dich, dann hängengeblieben, wenn sie frei ist und das Ticket nicht in der Prüfspalte', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.succeed('01')
    await settled()
    w.tick(100)
    w.sessions[0]!.status = 'needs-you'
    w.refresh()
    await settled()
    expect(runsOf(w)[0]).toMatchObject({ result: 'needs-you' })
    expect(runsOf(w)[0]?.end).toBeUndefined()
    w.tick(100)
    w.idle('01')
    w.refresh()
    await settled()
    expect(runsOf(w)[0]).toMatchObject({ result: 'stuck', end: 1_200 })
    // Der Nutzer antwortet in der freien Session, sie bringt das Ticket doch in die Prüfspalte.
    w.tick(100)
    w.board.tickets = w.board.tickets.map((entry) => ({ ...entry, stage: 'verify' }))
    w.refresh()
    await settled()
    expect(runsOf(w)[0]).toMatchObject({ result: 'in-review', end: 1_300 })
  })

  it('beendet einen Lauf als Check rot, sobald das Ticket eine neue Zeile **Check rot:** hat (Q41)', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.succeed('01')
    await settled()
    w.tick(100)
    w.board.tickets = w.board.tickets.map((entry) => ({ ...entry, stage: 'build', comments: '**Check rot:** Exit 1' }))
    w.refresh()
    await settled()
    expect(runsOf(w)[0]).toMatchObject({ result: 'check-red', end: 1_100 })
  })

  it('trägt einen gescheiterten Start mit Ende und Ausgabe ein; die Oberfläche bekommt ihn ohne Ausgabe', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01', 'prepare-failed')
    await settled()
    expect(runsOf(w)).toEqual([
      {
        ticket: path('01'),
        worktree: '/wt/f-01',
        start: 1_000,
        end: 1_000,
        result: 'prepare-failed',
        reason: 'prepare-failed',
        output: 'prepare-failed bei 01'
      }
    ])
    expect(w.published.at(-1)!.runs).toEqual([expect.not.objectContaining({ output: expect.anything() as unknown })])
  })

  it('legt bei „Erneut starten“ einen neuen Eintrag an, gekennzeichnet als von Hand', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01')
    await settled()
    w.tick(1_000)
    const retried = w.autopilot.retry(ENV, path('01'))
    await settled()
    w.succeed('01', 's-01b')
    await retried
    await settled()
    expect(runsOf(w).map(({ result, start, manual }) => [result, start, manual])).toEqual([
      ['start-failed', 1_000, undefined],
      ['running', 2_000, true]
    ])
  })

  it('liefert den Verlauf auch ohne Wächter aus dem Gespeicherten', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.fail('01')
    await settled()
    w.close()
    expect(w.autopilot.stateOf(ENV).runs).toEqual([
      {
        ticket: path('01'),
        worktree: '/wt/f-01',
        start: 1_000,
        end: 1_000,
        result: 'start-failed',
        reason: 'start-failed'
      }
    ])
  })
})
