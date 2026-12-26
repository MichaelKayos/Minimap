/** Ein Lauf, dessen Prozess abriss (remote-control/55). */
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import type { Print } from '@src/main/adapters/claude-native/access'
import { nativeResume, nativeStart } from '@src/shared/sessions/native-provider'
import { sessionId, init, delta, result, exit, config, line, request, setup } from './provider-run'

// remote-control/55: Ein Abriss ließ den Chat für immer mit „Ausgang unbekannt“ stehen und jede Nachricht abweisen.
it('gibt eine Session nach einem Abriss frei und setzt sie auf Wunsch fort', async () => {
  const turn = vi
    .fn<Print>()
    .mockImplementationOnce(async (_args, _options, stdout) => {
      stdout(line(init) + line(delta))
      return { exitCode: 1, stderr: '' }
    })
    .mockImplementation(async (_args, _options, stdout) => {
      stdout(line(init) + line(delta) + line(result))
      return exit
    })
  const { provider, connect, events, emit } = setup(turn)
  const input = await connect()
  await provider.start(request)
  await vi.waitFor(() => expect(events.at(-1)?.kind).toBe('connection-lost'))
  expect(await provider.start({ ...request, runId: v.parse(nativeStart.entries.runId, 'two') })).toEqual({
    reason: 'wrong-session'
  })
  expect(await provider.close(request.sessionId)).toEqual({ value: true })
  const lastRun = { config, runId: 'one', result: { kind: 'unknown' } }
  const resume = v.parse(nativeResume, { ...input, threadId: sessionId, sequence: 3, lastRun })
  expect(await provider.resume(resume, emit)).toMatchObject({ value: { phase: 'free' } })
  expect(await provider.start({ ...request, runId: v.parse(nativeStart.entries.runId, 'two') })).toEqual({
    value: true
  })
  await vi.waitFor(() => expect(events.at(-1)?.kind).toBe('completed'))
  expect(turn.mock.calls[1]?.[0]).toContain('--resume')
})
it('hält die Session nach einem Abriss, bis der alte Prozess nachweislich endet', async () => {
  let gone = () => {}
  const { provider, connect, events } = setup(async (_args, options, stdout) => {
    await options.beforeInput?.(1, new Promise((resolve) => (gone = resolve)))
    stdout(line(init) + line(delta))
    return { reason: 'unclear' }
  })
  const input = await connect()
  await provider.start(request)
  await vi.waitFor(() => expect(events.at(-1)?.kind).toBe('connection-lost'))
  const closed = vi.fn()
  const closing = provider.close(request.sessionId).then(closed)
  await new Promise((resolve) => setImmediate(resolve))
  expect(closed).not.toHaveBeenCalled()
  gone()
  await closing
  expect(closed).toHaveBeenCalledWith({ value: true })
  expect(await provider.open(input, () => {})).toHaveProperty('value')
})
