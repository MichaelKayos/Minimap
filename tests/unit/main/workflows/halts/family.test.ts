/** Ein Halt gilt für den Lauf und die Läufe, die er aufruft (workflows/84). */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { callNode, haltHarness, MINUTE, promptNode } from './halt-harness'

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'halt-family-'))
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(directory, { recursive: true, force: true })
})

async function calling(settings?: Record<string, unknown>) {
  const context = haltHarness(directory, [callNode(settings)], [promptNode()])
  await context.begin()
  await context.waits('kind')
  return context
}

it('hält Aufrufer und Aufgerufenen zusammen an und setzt beide fort', async () => {
  const context = await calling()
  expect(await context.halt('kind')).toEqual({ state: 'halted' })
  expect([context.state('def')?.status, context.state('kind')?.status]).toEqual(['paused', 'paused'])
  expect(context.monitor.halts.list()).toMatchObject([{ runId: context.run('def').runId, sessions: ['s1'] }])
  expect(await context.resume()).toEqual({ state: 'resumed' })
  expect([context.state('def')?.status, context.state('kind')?.status]).toEqual(['running', 'waiting'])
  expect(context.sessions.wake).toHaveBeenCalledTimes(1)
})

it('verschont mit „Fortsetzen“ am aufgerufenen Lauf die ganze Familie', async () => {
  const context = await calling()
  await context.halt()
  const { runId, checkpoints } = context.run('kind')
  await context.monitor.control({ kind: 'resume', runId, sequence: checkpoints.length }, context.page)
  expect(context.spare.mock.calls).toEqual([[context.run('def').runId]])
  expect(context.state('kind')?.status).toBe('waiting')
})

it('lässt den Aufrufer weiter warten, wenn der Aufgerufene dich braucht', async () => {
  const context = await calling()
  context.sessions.end.mockResolvedValueOnce('failed')
  expect(await context.halt()).toEqual({ reason: 'failed' })
  expect([context.state('def')?.status, context.state('kind')?.status]).toEqual(['running', 'blocked'])
  expect(context.monitor.halts.list()).toEqual([])
})

it('verschiebt die Frist eines Aufrufs um die Dauer des Halts', async () => {
  const context = haltHarness(directory, [callNode({ timeout: 10 })], [promptNode()])
  vi.useFakeTimers({ now: context.world.now, toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  const pass = async (minutes: number) => {
    context.world.now += minutes * MINUTE
    await vi.advanceTimersByTimeAsync(minutes * MINUTE)
  }
  // Der Zeitplan springt vor; die Uhr der Fristen folgt.
  const begun = context.begin()
  vi.setSystemTime(context.world.now + 100_000 * MINUTE)
  await begun
  vi.setSystemTime(context.world.now)
  await context.waits('kind')
  await pass(5)
  await context.halt()
  await pass(60)
  expect(context.state('kind')?.status).toBe('paused')
  await context.resume()
  await pass(4)
  expect(context.state('kind')?.status).toBe('waiting')
  await pass(2)
  expect(context.state('kind')?.status).toBe('cancelled')
})
