/** Einen Lauf eines Autopiloten anhalten und in derselben Session fortsetzen (workflows/84). */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { idle } from '@src/main/workflows/triggers/idle'
import { QUIET } from '@src/main/workflows/triggers/facts-wait'
import { sid } from '@tests/fakes/session-id'
import { readDecisionId } from '@src/shared/workflows/decision'
import { readFactsMarker } from '@src/shared/workflows/facts'
import { environment } from '../triggers/trigger-harness'
import { haltHarness, MINUTE, promptNode, serviceNode, timerNode } from './halt-harness'

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'halts-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

async function working() {
  const context = haltHarness(directory)
  await context.begin()
  await context.waits()
  return context
}
const lastOf = (context: Awaited<ReturnType<typeof working>>) => context.run().checkpoints.at(-1)

describe('Anhalten', () => {
  it('pausiert zuerst, nennt Session, Grund und Zeitpunkt und beendet dann die Session', async () => {
    const context = await working()
    expect(await context.halt()).toEqual({ state: 'halted' })
    expect(context.world.log).toEqual(['end s1 paused'])
    const { runId } = context.run()
    expect(context.monitor.halts.list()).toEqual([
      { runId, reason: 'fastlane', at: context.world.now, sessions: ['s1'] }
    ])
    // Der Prüfpunkt vor dem Beenden nennt die Session schon.
    const [ending] = context.run().checkpoints.filter(({ halt }) => halt)
    expect(ending?.halt).toEqual({
      reason: 'fastlane',
      phase: 'ending',
      sessions: [{ sessionId: 's1', invocationId: expect.any(Number) }]
    })
  })
  it('ändert an einem angehaltenen Lauf nichts mehr', async () => {
    const context = await working()
    await context.halt()
    const { length } = context.run().checkpoints
    expect(await context.halt()).toEqual({ state: 'halted' })
    await context.tick(90)
    expect(context.run().checkpoints).toHaveLength(length)
    expect(context.sessions.end).toHaveBeenCalledTimes(1)
  })
  it('wartet bei einem Start ohne bekannte Session auf ihre ID und hält dann im Takt an', async () => {
    const context = haltHarness(directory)
    let sent = (_: { sessionId: ReturnType<typeof sid> }) => {}
    context.send.mockImplementationOnce(() => new Promise((resolve) => (sent = resolve)))
    await context.begin()
    expect(await context.halt()).toEqual({ state: 'halting' })
    expect(context.state()?.status).toBe('running')
    await context.tick()
    expect(context.sessions.end).not.toHaveBeenCalled()
    context.world.sessions.set('spät', 'running')
    sent({ sessionId: sid('spät') })
    await context.waits()
    await context.tick()
    expect(context.world.log).toEqual(['end spät paused'])
    expect(context.monitor.halts.list()).toMatchObject([{ sessions: ['spät'] }])
  })
  it('lässt einen laufenden Befehl zu Ende gehen und beginnt danach erst mit dem Fortsetzen Neues', async () => {
    const context = haltHarness(directory, [serviceNode, promptNode()])
    let done = (_: { kind: 'complete' }) => {}
    context.message.mockImplementationOnce(() => new Promise((resolve) => (done = resolve)))
    await context.begin(0)
    await vi.waitFor(() => expect(context.message).toHaveBeenCalled())
    expect(await context.halt()).toEqual({ state: 'halting' })
    done({ kind: 'complete' })
    await vi.waitFor(async () => {
      await context.tick()
      expect(context.state()?.status).toBe('paused')
    })
    expect(context.state()?.pending).toEqual([])
    expect(context.send).not.toHaveBeenCalled()
    expect(await context.resume()).toEqual({ state: 'resumed' })
    await context.waits()
    expect(context.send).toHaveBeenCalledTimes(1)
  })
  it('nimmt einen Halt zurück, der noch wartete', async () => {
    const context = haltHarness(directory, [serviceNode, promptNode()])
    let done = (_: { kind: 'complete' }) => {}
    context.message.mockImplementationOnce(() => new Promise((resolve) => (done = resolve)))
    await context.begin(0)
    await vi.waitFor(() => expect(context.message).toHaveBeenCalled())
    await context.halt()
    expect(await context.resume()).toEqual({ state: 'resumed' })
    done({ kind: 'complete' })
    await context.waits()
    expect(context.sessions.wake).not.toHaveBeenCalled()
  })
  it('lässt einen ungewissen Start ungewiss: Der Lauf braucht dich, und nichts startet noch einmal', async () => {
    const context = haltHarness(directory)
    let sent = (_: { reason: 'unknown' }) => {}
    context.send.mockImplementationOnce(() => new Promise((resolve) => (sent = resolve)))
    await context.begin()
    expect(await context.halt()).toEqual({ state: 'halting' })
    sent({ reason: 'unknown' })
    await vi.waitFor(() => expect(context.state()?.pending[0]?.status).toBe('unknown'))
    await context.tick()
    expect(context.state()?.status).toBe('blocked')
    expect(context.monitor.halts.list()).toEqual([])
    expect(context.send).toHaveBeenCalledTimes(1)
  })
  it.each(['taken-over', 'unsupported', undefined] as const)('lässt eine Session %s in Ruhe', async (standing) => {
    const context = await working()
    context.world.sessions.set('s1', standing)
    expect(await context.halt()).toEqual({ reason: standing ?? 'unavailable' })
    expect(context.state()?.status).toBe('waiting')
    expect(context.sessions.end).not.toHaveBeenCalled()
    await context.tick()
    expect(context.monitor.halts.list()).toEqual([])
  })
  it('lässt den Lauf weitergehen, wenn der Nutzer die Session im letzten Moment übernahm', async () => {
    const context = await working()
    context.sessions.end.mockResolvedValueOnce('taken-over')
    expect(await context.halt()).toEqual({ reason: 'taken-over' })
    expect(context.state()?.status).toBe('waiting')
    expect(context.monitor.halts.list()).toEqual([])
  })
  it('hält nichts an, was nur auf einen Menschen wartet', async () => {
    const context = haltHarness(directory, [promptNode('job', 'confirmation')])
    await context.begin()
    await context.waits()
    context.world.activity = 'resting'
    expect(await context.halt()).toEqual({ reason: 'resting' })
    expect(context.state()?.status).toBe('waiting')
  })
  it('beendet auch die Session einer Bestätigung, solange sie noch arbeitet', async () => {
    const context = haltHarness(directory, [promptNode('job', 'confirmation')])
    await context.begin()
    await context.waits()
    expect(await context.halt()).toEqual({ state: 'halted' })
    expect(context.world.log).toEqual(['end s1 paused'])
  })
  it('hält nicht an, wenn sich nicht sagen lässt, ob die Session einer Bestätigung arbeitet', async () => {
    const context = haltHarness(directory, [promptNode('job', 'confirmation')])
    await context.begin()
    await context.waits()
    context.world.activity = undefined
    expect(await context.halt()).toEqual({ reason: 'unavailable' })
    expect(context.state()?.status).toBe('waiting')
  })
  it('braucht dich mit dem Grund, wenn sich die Session nicht beenden lässt', async () => {
    const context = await working()
    context.sessions.end.mockResolvedValueOnce('failed')
    expect(await context.halt()).toEqual({ reason: 'failed' })
    expect(lastOf(context)).toMatchObject({ kind: 'blocked', blockedBy: 'halt-failed', state: { status: 'blocked' } })
    expect(readDecisionId(context.state()?.pending[0]?.questionId ?? '')?.sessionId).toBe('s1')
    expect(context.monitor.halts.list()).toEqual([])
    expect(await context.resume()).toEqual({ reason: 'not-halted' })
  })
  it('meldet einen Halt nicht als Warten auf einen Menschen', async () => {
    const context = await working()
    const before = context.events.events.length
    await context.halt()
    await context.resume()
    expect(context.events.events.slice(before).map(({ name }) => name)).toEqual([])
  })
})

describe('Fortsetzen', () => {
  it('weckt dieselbe Session, erst danach läuft der Lauf weiter', async () => {
    const context = await working()
    const question = context.state()?.pending[0]?.questionId
    await context.halt()
    expect(await context.resume()).toEqual({ state: 'resumed' })
    expect(context.world.log).toEqual(['end s1 paused', 'wake s1 paused'])
    expect(context.state()).toMatchObject({ status: 'waiting', pending: [{ questionId: question }] })
    expect(context.monitor.halts.list()).toEqual([])
    expect(context.send).toHaveBeenCalledTimes(1)
  })
  it('geht auch über „Fortsetzen“ am Lauf und weckt dabei die Session', async () => {
    const context = await working()
    await context.halt()
    const { runId, checkpoints } = context.run()
    await context.monitor.control({ kind: 'resume', runId, sequence: checkpoints.length }, context.page)
    expect(context.sessions.wake).toHaveBeenCalledTimes(1)
    expect(context.state()?.status).toBe('waiting')
  })
  it('übersteht einen Neustart der App', async () => {
    const context = await working()
    await context.halt()
    context.reopen()
    await context.tick()
    expect(context.sessions.wake).not.toHaveBeenCalled()
    expect(context.monitor.halts.list()).toMatchObject([{ sessions: ['s1'] }])
    expect(await context.resume()).toEqual({ state: 'resumed' })
    expect(context.world.log.at(-1)).toBe('wake s1 paused')
  })
  it('beendet nach einem Neustart zu Ende, was mittendrin aufhörte', async () => {
    const context = await working()
    context.sessions.end.mockImplementationOnce(() => new Promise(() => {}))
    void context.halt()
    await vi.waitFor(() => expect(context.sessions.end).toHaveBeenCalledTimes(1))
    context.reopen()
    await context.tick()
    expect(context.world.log).toEqual(['end s1 paused'])
    expect(await context.halt()).toEqual({ state: 'halted' })
  })
  it('weckt nach einem Neustart mitten im Wecken nicht noch einmal: Es ist ungewiss', async () => {
    const context = await working()
    await context.halt()
    context.sessions.wake.mockImplementationOnce(({ begin }) => new Promise(() => void begin()))
    void context.resume()
    await vi.waitFor(() => expect(context.sessions.wake).toHaveBeenCalledTimes(1))
    context.reopen()
    await context.tick()
    expect(lastOf(context)).toMatchObject({ blockedBy: 'resume-uncertain', state: { status: 'blocked' } })
    expect(await context.resume()).toEqual({ reason: 'not-halted' })
    expect(context.sessions.wake).toHaveBeenCalledTimes(1)
  })
  it('weckt nie, was ein Mensch pausierte', async () => {
    const context = await working()
    const { runId, checkpoints } = context.run()
    await context.monitor.control({ kind: 'pause', runId, sequence: checkpoints.length }, context.page)
    expect(await context.halt()).toEqual({ reason: 'paused' })
    expect(await context.resume()).toEqual({ reason: 'not-halted' })
    context.reopen()
    await context.tick()
    expect(context.state()?.status).toBe('paused')
    expect(context.monitor.halts.list()).toEqual([])
    expect(context.sessions.wake).not.toHaveBeenCalled()
  })
  it.each(['running', 'taken-over'] as const)('startet nichts, wenn die Session schon läuft (%s)', async (standing) => {
    const context = await working()
    await context.halt()
    context.world.sessions.set('s1', standing)
    expect(await context.resume()).toEqual({ reason: 'failed' })
    expect(context.sessions.wake).not.toHaveBeenCalled()
    expect(lastOf(context)?.blockedBy).toBe('session-in-use')
  })
  it.each(['resume-failed', 'resume-uncertain', 'signed-out', 'flag-locked'] as const)(
    'braucht dich mit dem Grund %s und weckt nicht noch einmal',
    async (reason) => {
      const context = await working()
      await context.halt()
      context.sessions.wake.mockResolvedValueOnce(reason)
      expect(await context.resume()).toEqual({ reason: 'failed' })
      expect(lastOf(context)).toMatchObject({ blockedBy: reason, state: { status: 'blocked' } })
      expect(await context.resume()).toEqual({ reason: 'not-halted' })
      expect(context.sessions.wake).toHaveBeenCalledTimes(1)
    }
  )
  it('behält den Halt, solange nichts starten darf, und versucht es nicht ohne Pause', async () => {
    const context = await working()
    await context.halt()
    context.world.owns = false
    expect(await context.resume()).toEqual({ reason: 'later' })
    expect(context.sessions.wake).not.toHaveBeenCalled()
    context.world.owns = true
    context.sessions.wake.mockResolvedValueOnce('later')
    expect(await context.resume()).toEqual({ reason: 'later' })
    expect(await context.resume()).toEqual({ reason: 'later' })
    expect(context.sessions.wake).toHaveBeenCalledTimes(1)
    expect(context.monitor.halts.list()).toMatchObject([{ sessions: ['s1'] }])
    context.world.now += MINUTE
    expect(await context.resume()).toEqual({ state: 'resumed' })
  })
  it('weckt nichts mehr, wenn der Lauf im Halt beendet wurde', async () => {
    const context = await working()
    await context.halt()
    const { runId, checkpoints } = context.run()
    await context.monitor.control({ kind: 'stop', runId, sequence: checkpoints.length }, context.page)
    expect(context.monitor.halts.list()).toEqual([])
    expect(await context.resume()).toEqual({ reason: 'not-halted' })
    expect(context.sessions.wake).not.toHaveBeenCalled()
  })
})

describe('Fristen im Halt', () => {
  it('verschiebt die Frist geprüfter Bedingungen um die Dauer des Halts', async () => {
    const context = await working()
    await context.tick(50)
    await context.halt()
    context.world.now += 300 * MINUTE
    await context.resume()
    await context.tick(9)
    expect(readFactsMarker(context.state()?.pending[0]?.questionId)).toBeDefined()
    await context.tick(2)
    await vi.waitFor(() => expect(readDecisionId(context.state()?.pending[0]?.questionId ?? '')).toBeDefined())
  })
  it('urteilt nach dem Fortsetzen nicht nach der Ruhe von davor', async () => {
    const context = await working()
    context.world.activity = 'resting'
    await context.tick()
    await context.halt()
    context.world.now += 60 * MINUTE
    await context.resume()
    await context.tick()
    expect(readFactsMarker(context.state()?.pending[0]?.questionId)).toBeDefined()
    await context.tick(QUIET / MINUTE)
    await vi.waitFor(() => expect(readFactsMarker(context.state()?.pending[0]?.questionId)).toBeUndefined())
  })
  it('hält einen Lauf ohne Session an und lässt dabei seinen Zeitgeber stehen', async () => {
    const context = haltHarness(directory, [timerNode, promptNode()])
    await context.begin(0)
    await context.waits()
    await context.tick(20)
    expect(await context.halt()).toEqual({ state: 'halted' })
    expect(context.sessions.end).not.toHaveBeenCalled()
    await context.tick(300)
    await context.resume()
    await context.tick(9)
    expect(context.send).not.toHaveBeenCalled()
    await context.tick(2)
    await vi.waitFor(() => expect(context.send).toHaveBeenCalledTimes(1))
  })
  it('behält im Halt seinen Platz unter den gleichzeitigen Läufen', async () => {
    const context = await working()
    const isIdle = () => idle(context.run(), environment, context.world.now, async () => 'resting')
    await context.halt()
    expect(await isIdle()).toBe(false)
  })
  it('schließt mit einem frischen Label seit dem Beginn des Schritts auf demselben Commit ab', async () => {
    const context = await working()
    await context.tick(10)
    await context.halt()
    context.world.now += 120 * MINUTE
    await context.resume()
    context.world.labelled = context.world.now
    context.world.activity = 'resting'
    await context.tick(1)
    await context.tick(QUIET / MINUTE)
    await vi.waitFor(() => expect(context.state()?.status).toBe('completed'))
  })
})
