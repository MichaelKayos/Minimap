import { describe, expect, it, vi } from 'vitest'
import { createAutopilot } from '@src/main/autopilot/watcher'
import type { FailureKind } from '@src/shared/failure'
import {
  after,
  ENV,
  memoryOf,
  path,
  running,
  runsOf,
  settled,
  started,
  ticket,
  world,
  type World
} from './watcher-world'

/** Die Zeitgrenze (laufgrenzen/05): ab Werk 120 Minuten; die Uhr des Laufs prüft `watcher-time-limit-clock.test.ts`. */
const LIMIT_MS = 120 * 60_000

describe('Zeitgrenze: Stopp bei Ablauf', () => {
  it('stellt den Wecker auf die Frist und stoppt dann den Lauf, vor der nächsten Lesung und nie als hängengeblieben', async () => {
    const w = await running()
    const wake = w.wakes.findLast(({ cancelled }) => !cancelled)!
    expect(wake.ms).toBe(LIMIT_MS)
    w.tick(LIMIT_MS)
    wake.run()
    await settled()
    expect(w.stop.mock.calls).toEqual([['s-01']])
    const run = { ticket: path('01'), result: 'limit-stopped', limit: 'time', start: 1_000, end: 1_000 + LIMIT_MS }
    expect(runsOf(w)).toEqual([expect.objectContaining(run)])
    expect(w.published.flatMap(({ runs }) => runs.map(({ result }) => result))).not.toContain('stuck')
    expect(w.published.at(-1)!.stuck).toEqual([{ ticket: path('01'), worktree: '/wt/f-01' }])
    await after(w, 60_000)
    expect(runsOf(w)).toEqual([expect.objectContaining(run)])
    expect(w.stop).toHaveBeenCalledTimes(1)
  })

  it('stoppt vor der Frist nicht', async () => {
    const w = await running()
    await after(w, LIMIT_MS - 1)
    expect(w.stop).not.toHaveBeenCalled()
  })

  it('nimmt die eingestellte Zeit, auch für einen schon laufenden Lauf', async () => {
    const w = await running()
    w.tick(30 * 60_000)
    w.configure({ on: true, timeLimit: 30 })
    await settled()
    expect(w.stop).toHaveBeenCalledTimes(1)
    expect(w.noteLimit).toHaveBeenCalledWith('/wt/f-01', path('01'), 30)
  })

  it('stoppt nach der Frist bei der nächsten Lesung; das Ende ist die Beobachtung', async () => {
    const before = await running()
    before.close()
    const w = world(before.appData)
    w.board.tickets = before.board.tickets
    w.worktrees.push(...before.worktrees)
    w.sessions.push(...before.sessions)
    w.tick(5 * LIMIT_MS)
    w.open()
    await settled()
    expect(before.stop).not.toHaveBeenCalled()
    expect(runsOf(w)).toEqual([
      expect.objectContaining({ result: 'limit-stopped', limit: 'time', end: 1_000 + 5 * LIMIT_MS })
    ])
  })

  it.each(['needs-you', 'free'] as const)('stoppt eine Session auf %s nie', async (status) => {
    const w = await running()
    w.sessions[0]!.status = status
    await after(w, LIMIT_MS * 3)
    expect(w.stop).not.toHaveBeenCalled()
  })

  it('stoppt eine Session mit offener Entscheidung nicht', async () => {
    const w = await running()
    w.deciding.push('s-01')
    await after(w, LIMIT_MS)
    expect(w.stop).not.toHaveBeenCalled()
  })

  it.each([
    ['gestellten', 0],
    ['noch nicht gestellten', 99]
  ])('stoppt nicht mit einer %s Rückfrage an die Inbox, auch wenn die Session noch arbeitet', async (_name, held) => {
    const w = await running()
    Object.assign(w.inbox, { on: true, held })
    w.board.tickets = w.board.tickets.map((one) => ({ ...one, comments: '**Frage:** x' }))
    await after(w, LIMIT_MS)
    expect(w.askQuestion).toHaveBeenCalled()
    expect(w.stop).not.toHaveBeenCalled()
    expect(runsOf(w)).toEqual([expect.not.objectContaining({ end: expect.any(Number) })])
  })

  it('stoppt an der Grenze, wenn die Session nach der Antwort weiterarbeitet', async () => {
    const w = await running()
    w.inbox.on = true
    w.board.tickets = w.board.tickets.map((one) => ({ ...one, comments: '**Frage:** x' }))
    await after(w, 60_000)
    w.inbox.asked[0]!.state = 'finished'
    await after(w, 60_000)
    await after(w, LIMIT_MS)
    expect(w.stop).toHaveBeenCalledTimes(1)
    expect(runsOf(w)).toEqual([expect.objectContaining({ result: 'limit-stopped' })])
  })

  it.each([
    ['in-review', { stage: 'verify' }],
    ['check-red', { comments: '**Check rot:** x' }],
    ['question-open', { comments: '**Frage:** x' }]
  ])('beendet einen Lauf, der schon %s ist, mit diesem Wort statt an der Grenze', async (result, fields) => {
    const w = await running()
    w.board.tickets = w.board.tickets.map((one) => ({ ...one, ...fields }))
    await after(w, LIMIT_MS)
    expect(w.stop).not.toHaveBeenCalled()
    expect(runsOf(w)).toEqual([expect.objectContaining({ result })])
  })

  it('stoppt nicht, wenn ein anderer Prozess die Sperre hält', async () => {
    const before = await running()
    before.close()
    const locks = { busy: () => true, acquire: () => false, release: () => {}, dispose: () => {} }
    const w = world(before.appData)
    w.board.tickets = before.board.tickets
    w.worktrees.push(...before.worktrees)
    w.sessions.push(...before.sessions)
    const pilot = createAutopilot({ ...w.deps, locks })
    w.tick(LIMIT_MS)
    const page = w.open()
    w.close()
    pilot.dialog(ENV, page, true)
    await settled()
    pilot.dispose()
    expect(w.stop).not.toHaveBeenCalled()
  })

  it('behält den Grenzstopp, wenn die Zeile im Ticket scheitert, und meldet es im Protokoll', async () => {
    const w = await running()
    w.noteLimit.mockResolvedValueOnce({ reason: 'locked' })
    await after(w, LIMIT_MS)
    expect(runsOf(w)).toEqual([expect.objectContaining({ result: 'limit-stopped' })])
    expect(w.log.error.mock.calls).toEqual([[expect.stringContaining(path('01')), 'locked']])
  })
})

describe('Zeitgrenze: der Stopp scheitert', () => {
  it.each<FailureKind>(['busy', 'elsewhere', 'cli-failed'])(
    'lässt den Lauf bei %s offen, merkt sich den Grund und versucht es nicht noch einmal',
    async (kind) => {
      const w = await running()
      w.stop.mockResolvedValueOnce({ ok: false, failure: { kind, message: 'x' } })
      await after(w, LIMIT_MS)
      const failure = { ticket: path('01'), start: 1_000, reason: kind }
      expect(runsOf(w)[0]).toMatchObject({ result: 'running' })
      expect(runsOf(w)[0]!.end).toBeUndefined()
      expect(w.published.at(-1)!.stopFailures).toEqual([failure])
      await after(w, LIMIT_MS)
      expect(w.stop).toHaveBeenCalledTimes(1)
      expect(memoryOf(w).stopFailures).toEqual([failure])
      expect(w.noteLimit).not.toHaveBeenCalled()
    }
  )

  it('vergisst den gescheiterten Stopp, sobald der Lauf endet', async () => {
    const w = await running()
    w.stop.mockResolvedValueOnce({ ok: false, failure: { kind: 'busy', message: 'x' } })
    await after(w, LIMIT_MS)
    w.sessions.length = 0
    await after(w, 1)
    await after(w, 1)
    expect(runsOf(w)[0]).toMatchObject({ result: 'stuck' })
    expect(memoryOf(w).stopFailures).toBeUndefined()
  })

  it('schreibt keinen Grenzstopp, wenn die Session inzwischen zu Ende war', async () => {
    const w = await running()
    w.stop.mockImplementationOnce(async () => {
      w.sessions.length = 0
      return { ok: true, stopped: false }
    })
    await after(w, LIMIT_MS)
    expect(runsOf(w)[0]).toMatchObject({ result: 'stuck' })
    expect(memoryOf(w).stopFailures).toBeUndefined()
  })

  it('nennt es, wenn der Stopp eine arbeitende Session eines anderen Anbieters nicht erreicht', async () => {
    const w = await running()
    w.stop.mockResolvedValueOnce({ ok: true, stopped: false })
    await after(w, LIMIT_MS)
    expect(runsOf(w)[0]).toMatchObject({ result: 'running' })
    expect(w.published.at(-1)!.stopFailures).toMatchObject([{ reason: 'path-unsupported' }])
  })

  it('behandelt einen Wurf wie einen gescheiterten Stopp', async () => {
    const w = await running()
    w.stop.mockRejectedValueOnce(new Error('kaputt'))
    await after(w, LIMIT_MS)
    expect(w.published.at(-1)!.stopFailures).toMatchObject([{ reason: 'unexpected' }])
    expect(w.log.error).toHaveBeenCalledTimes(1)
  })
})

describe('Zeitgrenze: kein Neustart ohne Klick', () => {
  it('zeigt es auch dann als hängengeblieben, wenn die Liste die beendete Session nicht mehr nennt', async () => {
    const w = await running()
    w.board.tickets = [ticket('01', { sessions: w.board.tickets[0]!.sessions })]
    await after(w, LIMIT_MS)
    w.sessions.length = 0
    await after(w, 1)
    expect(w.published.at(-1)).toMatchObject({ held: [], stuck: [{ ticket: path('01'), worktree: '/wt/f-01' }] })
  })

  it('zeigt ein Ticket, das noch in der Auslöserspalte steht, als hängengeblieben und holt es erst nach „Erneut starten“', async () => {
    const w = await running()
    w.board.tickets = [ticket('01', { sessions: w.board.tickets[0]!.sessions })]
    await after(w, LIMIT_MS)
    await after(w, LIMIT_MS)
    expect(started(w.start)).toEqual([path('01')])
    expect(w.published.at(-1)).toMatchObject({
      pickable: [],
      stuck: [{ ticket: path('01'), worktree: '/wt/f-01' }]
    })
    void w.autopilot.retry(ENV, path('01'))
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('01')])
  })
})

describe('Schutzschalter nach 3 Grenzstopps', () => {
  /** Holt das nächste Ticket und lässt es an die Grenze laufen. */
  async function toLimit(w: World, number: string): Promise<void> {
    if (w.pending.length) w.succeed(number)
    await settled()
    await after(w, LIMIT_MS)
  }

  it('hält nach 3 in Folge an und holt nach „Fortsetzen“ wieder', async () => {
    const w = await running(['01', '02', '03', '04'])
    for (const number of ['01', '02', '03']) await toLimit(w, number)
    expect(w.published.at(-1)).toMatchObject({ on: true, paused: { reason: 'limit-stops' } })
    expect(started(w.start)).toEqual([path('01'), path('02'), path('03')])
    w.tick(1)
    w.autopilot.resume(ENV)
    await settled()
    expect(w.published.at(-1)!.paused).toBeUndefined()
    expect(started(w.start).at(-1)).toBe(path('04'))
    // Die Reihe beginnt von vorn: Der vierte Grenzstopp hält nicht wieder an.
    await toLimit(w, '04')
    expect(w.stop).toHaveBeenCalledTimes(4)
    expect(w.published.at(-1)!.paused).toBeUndefined()
  })

  it('ein anderes Ergebnis dazwischen setzt den Zähler zurück', async () => {
    const w = await running(['01', '02', '03', '04', '05'])
    await toLimit(w, '01')
    await toLimit(w, '02')
    w.succeed('03')
    await settled()
    w.board.tickets = w.board.tickets.map((one) => (one.number === '03' ? { ...one, stage: 'verify' } : one))
    w.idle('03')
    await after(w, 1)
    await toLimit(w, '04')
    expect(w.stop).toHaveBeenCalledTimes(3)
    expect(w.published.at(-1)!.paused).toBeUndefined()
  })

  it('stoppt auch angehalten einen Lauf, der die Grenze erreicht', async () => {
    const w = await running(['01'])
    w.deps.store.saveMemory(ENV, { ...memoryOf(w), paused: { reason: 'start-failures', at: 1 } })
    await after(w, LIMIT_MS)
    expect(w.stop).toHaveBeenCalledTimes(1)
    expect(w.published.at(-1)!.paused).toEqual({ reason: 'start-failures', at: 1 })
  })
})

describe('Zeitgrenze und Limit des Kontos', () => {
  it('stoppt einen Lauf an der Zeitgrenze auch, während der Autopilot auf das Limit seines Kontos wartet', async () => {
    const w = await running()
    w.account.reached = { limit: {}, at: 900 }
    await after(w, LIMIT_MS)
    expect(w.stop).toHaveBeenCalledTimes(1)
    expect(runsOf(w)).toEqual([expect.objectContaining({ result: 'limit-stopped' })])
    expect(w.published.at(-1)).toMatchObject({ limit: {} })
  })

  it('gibt den Anspruch auf das Ticket frei, wenn das Konto den Start aufhält', async () => {
    const w = world()
    const dispose = vi.fn()
    w.deps.claimTicket = () => ({ dispose })
    w.accountNeed.mockResolvedValue('signed-out')
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(runsOf(w)).toEqual([])
    expect(w.published.at(-1)).toMatchObject({ account: 'signed-out', pickable: [{ ticket: path('01') }] })
  })
})
