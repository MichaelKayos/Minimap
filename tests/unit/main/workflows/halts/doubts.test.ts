/**
 * Wenn sich beim Halt etwas gerade nicht sagen oder nicht tun lässt (workflows/84): Er bleibt, versucht es mit Abstand
 * wieder und gibt nach einer Grenze auf. Das Laufjournal wächst dabei nicht.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { haltHarness, MINUTE } from './halt-harness'

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'halt-doubts-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

async function working() {
  const context = haltHarness(directory)
  await context.begin()
  await context.waits()
  return context
}
type Context = Awaited<ReturnType<typeof working>>
const phaseOf = (context: Context) => context.run().checkpoints.at(-1)?.halt?.phase

describe('Die Abfrage der Session scheitert beim Beenden', () => {
  it.each([
    ['ohne Antwort', (context: Context) => context.sessions.end.mockRejectedValueOnce(new Error('CLI'))],
    ['mit ungewissem Stand', (context: Context) => context.sessions.end.mockResolvedValueOnce('unknown')]
  ])('%s: Der Halt bleibt und beendet sie später', async (_, fail) => {
    const context = await working()
    fail(context)
    expect(await context.halt()).toEqual({ state: 'halting' })
    expect([context.state()?.status, phaseOf(context)]).toEqual(['paused', 'ending'])
    await context.tick()
    expect(context.sessions.end).toHaveBeenCalledTimes(1)
    await context.tick(1)
    expect(context.world.log).toEqual(['end s1 paused'])
    expect(phaseOf(context)).toBe('halted')
    expect(await context.resume()).toEqual({ state: 'resumed' })
  })

  it('gibt nach einer Grenze auf: Der Lauf braucht dich', async () => {
    const context = await working()
    context.sessions.end.mockResolvedValue('unknown')
    await context.halt()
    const { length } = context.run().checkpoints
    for (let minute = 0; minute < 5; minute++) await context.tick(1)
    expect(phaseOf(context)).toBe('ending')
    expect(context.run().checkpoints).toHaveLength(length)
    for (let minute = 0; minute < 10; minute++) await context.tick(1)
    expect(context.run().checkpoints.at(-1)).toMatchObject({ blockedBy: 'halt-failed', state: { status: 'blocked' } })
    expect(context.sessions.end).toHaveBeenCalledTimes(10)
  })

  it('weckt nichts, solange ungewiss ist, ob die Session endete', async () => {
    const context = await working()
    context.sessions.end.mockResolvedValueOnce('unknown')
    await context.halt()
    expect(await context.resume()).toEqual({ reason: 'later' })
    expect(context.sessions.wake).not.toHaveBeenCalled()
    context.world.now += MINUTE
    expect(await context.resume()).toEqual({ state: 'resumed' })
    expect(context.world.log).toEqual(['end s1 paused', 'wake s1 paused'])
  })
})

it('räumt nach einem Neustart erst auf, wenn die Anbieter geprüft sind', async () => {
  const context = await working()
  context.sessions.end.mockImplementationOnce(() => new Promise(() => {}))
  void context.halt()
  await vi.waitFor(() => expect(context.sessions.end).toHaveBeenCalledTimes(1))
  context.reopen()
  context.world.checking = true
  await context.tick()
  expect(context.sessions.end).toHaveBeenCalledTimes(1)
  context.world.checking = false
  await context.tick()
  expect(context.sessions.end).toHaveBeenCalledTimes(2)
  expect(phaseOf(context)).toBe('halted')
})

describe('Die Session lässt sich nicht wecken', () => {
  it('schreibt nichts ins Journal, solange vor dem Start etwas dagegen spricht, und wartet immer länger', async () => {
    const context = await working()
    await context.halt()
    const { length } = context.run().checkpoints
    context.sessions.wake.mockResolvedValue('later')
    for (let step = 0; step < 120; step++) {
      expect(await context.resume()).toEqual({ reason: 'later' })
      context.world.now += MINUTE / 2
    }
    expect(context.run().checkpoints).toHaveLength(length)
    // 0,5, 1, 2, 4 Minuten, dann alle fünf.
    expect(context.sessions.wake).toHaveBeenCalledTimes(15)
  })

  it('wartet nach einem Erfolg wieder kurz, und „Fortsetzen“ von Hand wartet nie', async () => {
    const context = await working()
    await context.halt()
    context.sessions.wake.mockResolvedValueOnce('later').mockResolvedValueOnce('later')
    await context.resume()
    context.world.now += MINUTE
    await context.resume()
    const { runId, checkpoints } = context.run()
    await context.monitor.control({ kind: 'resume', runId, sequence: checkpoints.length }, context.page)
    expect(context.sessions.wake).toHaveBeenCalledTimes(3)
    expect(context.state()?.status).toBe('waiting')
  })
})
