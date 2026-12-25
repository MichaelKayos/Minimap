/** Der Ticket-Autopilot macht der Fastlane Platz (workflows/89): Seine Session endet und geht später in derselben weiter. */
import { describe, expect, it } from 'vitest'
import { sid } from '@tests/fakes/session-id'
import { halted, join, MINUTE, restarted, runOf } from './halt-world'
import { after, ENV, path, running, settled, started } from './watcher-world'

const HOUR = 60 * MINUTE

describe('Anhalten', () => {
  it('steht im Verlauf, bevor die Session endet, und lässt den Worktree stehen', async () => {
    const w = await running()
    const lane = join(w)
    const phases: unknown[] = []
    lane.sessions.end.mockImplementation(async () => {
      phases.push(runOf(w)?.halt?.phase)
      w.sessions[0]!.status = 'ended'
      return 'ended'
    })
    await lane.rest(true)
    expect(phases).toEqual(['ending'])
    expect(runOf(w)).toMatchObject({ result: 'running', halt: { phase: 'halted' } })
    expect(w.worktrees).toHaveLength(1)
  })

  it('beendet nichts, wenn sich der Halt nicht speichern lässt', async () => {
    const w = await running()
    const lane = join(w)
    w.deps.runs.update = () => ({ reason: 'storage' })
    await lane.rest(true)
    expect(lane.sessions.end).not.toHaveBeenCalled()
  })

  it('lässt eine Session in Ruhe, die auf den Nutzer wartet', async () => {
    const w = await running()
    const lane = join(w)
    w.sessions[0]!.status = 'needs-you'
    await lane.rest(true)
    w.sessions[0]!.status = 'running'
    w.deciding.push('s-01')
    await after(w, MINUTE)
    expect(lane.sessions.end).not.toHaveBeenCalled()
  })

  it('lässt eine von Hand gestartete Session in Ruhe', async () => {
    const w = await running()
    const lane = join(w)
    w.deps.runs.update(ENV, (runs) => runs.map((run) => ({ ...run, manual: true })))
    await lane.rest(true)
    expect(lane.sessions.end).not.toHaveBeenCalled()
  })

  it.each(['look', 'end'] as const)('lässt eine übernommene Session für immer in Ruhe (%s)', async (step) => {
    const w = await running()
    const lane = join(w)
    lane.sessions[step].mockResolvedValueOnce('taken-over')
    await lane.rest(true)
    await after(w, HOUR)
    expect(lane.sessions.end).toHaveBeenCalledTimes(step === 'end' ? 1 : 0)
    expect(runOf(w)).toMatchObject({ takenOver: true, result: 'running', clock: { working: true } })
    expect(runOf(w)?.halt).toBeUndefined()
  })

  it('fragt eine Session nur einmal, die Minimap nicht anhalten kann', async () => {
    const w = await running()
    const lane = join(w)
    lane.sessions.look.mockResolvedValue('unsupported')
    await lane.rest(true)
    await after(w, HOUR)
    expect(lane.sessions.look).toHaveBeenCalledTimes(1)
    expect(runOf(w)).toMatchObject({ result: 'running' })
  })

  it('lässt den Lauf weiterarbeiten, wenn das Beenden scheitert', async () => {
    const w = await running()
    const lane = join(w)
    lane.sessions.end.mockResolvedValue('failed')
    await lane.rest(true)
    await after(w, MINUTE)
    expect(lane.sessions.end).toHaveBeenCalledTimes(1)
    expect(runOf(w)).toMatchObject({ result: 'running', clock: { working: true } })
    expect(runOf(w)?.halt).toBeUndefined()
  })
})

it('fragt später wieder, wenn ungewiss ist, ob die Session endete', async () => {
  const w = await running()
  const lane = join(w)
  lane.sessions.end.mockResolvedValueOnce('unknown').mockRejectedValueOnce(new Error('CLI'))
  await lane.rest(true)
  expect(runOf(w)?.halt?.phase).toBe('ending')
  await after(w, MINUTE)
  await after(w, MINUTE)
  expect(runOf(w)?.halt?.phase).toBe('halted')
})

it('gibt nach einer Grenze auf, solange ungewiss bleibt, ob die Session endete', { timeout: 20_000 }, async () => {
  const w = await running()
  const lane = join(w)
  lane.sessions.end.mockResolvedValue('unknown')
  await lane.rest(true)
  for (let minute = 0; minute < 15; minute++) await after(w, MINUTE)
  expect(lane.sessions.end).toHaveBeenCalledTimes(10)
  expect(runOf(w)).toMatchObject({ result: 'running', clock: { working: true } })
  expect(runOf(w)?.halt).toBeUndefined()
})

describe('Ein angehaltenes Ticket', () => {
  it('ist nicht hängengeblieben und erreicht keine Zeitgrenze', async () => {
    const { w } = await halted()
    await after(w, 10 * HOUR)
    expect(w.stop).not.toHaveBeenCalled()
    expect(runOf(w)).toMatchObject({ result: 'running', clock: { working: false } })
    expect(runOf(w)?.end).toBeUndefined()
    expect(w.autopilot.stateOf(ENV)).toMatchObject({ stuck: [], claimed: [{ ticket: path('01') }] })
    expect(w.deps.store.memory(ENV)).toMatchObject({ streak: 0, failures: [] })
  })

  it('startet nicht ein zweites Mal, auch nicht aus der Auslöserspalte', async () => {
    const { w } = await halted()
    w.board.tickets = [{ ...w.board.tickets[0]!, stage: 'ready' }]
    await after(w, HOUR)
    expect(started(w.start)).toEqual([path('01')])
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'working' })
    expect(await w.autopilot.ticketHeld(ENV, path('01'), async () => false)).toBe('held')
  })

  it('zeigt den Fenstern nichts vom Gedächtnis des Halts', async () => {
    const { w } = await halted()
    expect(Object.keys(w.autopilot.stateOf(ENV).runs[0]!)).not.toContain('halt')
  })

  it('ist fertig, wenn es doch schon in der Prüfspalte steht', async () => {
    const { w, rest, sessions } = await halted()
    w.board.tickets = [{ ...w.board.tickets[0]!, stage: 'verify' }]
    await rest(false)
    expect(runOf(w)).toMatchObject({ result: 'in-review' })
    expect(sessions.wake).not.toHaveBeenCalled()
  })
})

describe('Fortsetzen', () => {
  it('weckt dieselbe Session, und die Uhr zählt nur ihre Arbeit', async () => {
    const { w, rest, sessions } = await halted()
    const worked = runOf(w)?.clock?.worked
    w.tick(5 * HOUR)
    await rest(false)
    expect(sessions.wake).toHaveBeenCalledTimes(1)
    expect(sessions.wake.mock.calls[0]![0]).toMatchObject({ environment: ENV, sessionId: sid('s-01') })
    await after(w, 0)
    expect(runOf(w)).toMatchObject({ result: 'running', clock: { worked, working: true } })
    expect(runOf(w)?.halt).toBeUndefined()
    expect(started(w.start)).toHaveLength(1)
  })

  it('geht auch weiter, wenn der Autopilot inzwischen aus ist', async () => {
    const { w, rest, sessions } = await halted()
    w.configure({ on: false })
    await settled()
    await rest(false)
    expect(sessions.wake).toHaveBeenCalledTimes(1)
  })

  it('wartet das Ende eines Kontolimits ab', async () => {
    const { w, rest, sessions } = await halted()
    w.account.reached = { limit: { until: w.deps.now() + HOUR }, at: w.deps.now() }
    await rest(false)
    expect(sessions.wake).not.toHaveBeenCalled()
    expect(runOf(w)).toMatchObject({ halt: { phase: 'halted' } })
    await after(w, HOUR + 1)
    expect(sessions.wake).toHaveBeenCalledTimes(1)
  })

  it.each(['later', 'rate-limited'] as const)('versucht es nach %s später noch einmal', async (outcome) => {
    const { w, rest, sessions } = await halted()
    sessions.wake.mockResolvedValueOnce(outcome)
    await rest(false)
    await after(w, 1)
    expect(sessions.wake).toHaveBeenCalledTimes(1)
    expect(runOf(w)).toMatchObject({ halt: { phase: 'halted' } })
    const next = w.wakes.findLast(({ cancelled }) => !cancelled)!
    expect(next.ms).toBeLessThanOrEqual(MINUTE)
    w.tick(next.ms)
    next.run()
    await settled()
    expect(sessions.wake).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['session-in-use', 'elsewhere'],
    ['resume-failed', 'cli-failed'],
    ['workspace-trust', 'workspace-trust'],
    ['signed-out', 'signed-out']
  ] as const)('zeigt es nach %s als hängengeblieben mit Grund', async (outcome, failure) => {
    const { w, rest, sessions } = await halted()
    sessions.wake.mockResolvedValue(outcome)
    await rest(false)
    expect(runOf(w)).toMatchObject({ result: 'stuck', failure })
    expect(w.autopilot.stateOf(ENV).stuck).toMatchObject([{ ticket: path('01') }])
    await after(w, HOUR)
    expect(sessions.wake).toHaveBeenCalledTimes(1)
  })

  it('wiederholt ein ungewisses Wecken nie und wartet eine Minute, ob die Session doch arbeitet', async () => {
    const { w, rest, sessions } = await halted()
    sessions.wake.mockResolvedValue('resume-uncertain')
    await rest(false)
    expect(runOf(w)).toMatchObject({ result: 'running' })
    await after(w, 2 * MINUTE)
    expect(sessions.wake).toHaveBeenCalledTimes(1)
    expect(runOf(w)).toMatchObject({ result: 'stuck', failure: 'unclear-start' })
  })

  it('gehört dem Nutzer, wenn er die Session während des Halts selbst öffnet', async () => {
    const { w, rest, sessions } = await halted()
    Object.assign(w.sessions[0]!, { status: 'running', location: 'terminal' })
    await after(w, MINUTE)
    expect(runOf(w)).toMatchObject({ takenOver: true, result: 'running' })
    await rest(false)
    await rest(true)
    expect(sessions.wake).not.toHaveBeenCalled()
    expect(sessions.end).toHaveBeenCalledTimes(1)
  })
})

describe('Endet die App dazwischen', () => {
  it('beendet sie die Session nach „ending“ noch und weckt sie danach einmal', async () => {
    const { w: before } = await halted()
    Object.assign(before.sessions[0]!, { status: 'running', location: 'background' })
    const { w, rest, sessions } = await restarted(before, 'ending')
    w.open()
    await rest(true)
    expect(sessions.end).toHaveBeenCalledTimes(1)
    expect(runOf(w)).toMatchObject({ halt: { phase: 'halted' } })
    await rest(false)
    expect(sessions.wake).toHaveBeenCalledTimes(1)
  })

  it('bleibt das Ticket angehalten, bis feststeht, ob die Fastlane noch hält', async () => {
    const { w: before } = await halted()
    const { w, rest, sessions } = await restarted(before)
    w.open()
    await rest(undefined)
    expect(runOf(w)).toMatchObject({ result: 'running', halt: { phase: 'halted' } })
    await rest(false)
    expect(sessions.wake).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['arbeitet sie, geht der Lauf weiter', 'running', 'running'],
    ['steht sie, braucht das Ticket dich', 'ended', 'stuck']
  ] as const)('weckt sie nach „waking“ nie noch einmal: %s', async (_, status, result) => {
    const { w: before } = await halted()
    Object.assign(before.sessions[0]!, { status, location: status === 'ended' ? 'nowhere' : 'background' })
    const { w, rest, sessions } = await restarted(before, 'waking')
    w.open()
    await rest(false)
    await after(w, 2 * MINUTE)
    expect(sessions.wake).not.toHaveBeenCalled()
    expect(runOf(w)?.result).toBe(result)
  })

  it('bleibt es bei geschlossener Umgebung angehalten und geht beim Öffnen weiter', async () => {
    const { w, rest, sessions } = await halted()
    w.close()
    await rest(false)
    expect(sessions.wake).not.toHaveBeenCalled()
    w.open()
    await settled()
    expect(sessions.wake).toHaveBeenCalledTimes(1)
  })
})

it('hält auch ein Ticket an, dessen Start noch unterwegs war', async () => {
  const w = await running(['01', '02'], 2)
  const lane = join(w)
  await lane.rest(true)
  expect(lane.sessions.end).toHaveBeenCalledTimes(1)
  w.succeed('02')
  await after(w, 1)
  expect(lane.sessions.end).toHaveBeenCalledTimes(2)
  expect(runOf(w, '02')).toMatchObject({ halt: { phase: 'halted' } })
})
