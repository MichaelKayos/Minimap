import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { expect, it, vi } from 'vitest'
import { codexCalls } from '@tests/fakes/codex-calls'
import { codexQuota } from '@src/main/adapters/quota/codex'

const spawn = vi.hoisted(() => vi.fn())
vi.mock('node:child_process', () => ({ spawn }))

async function start() {
  const stdin = new PassThrough()
  const stdout = new PassThrough()
  const kill = vi.fn()
  spawn.mockReturnValueOnce(Object.assign(new EventEmitter(), { stdin, stdout, kill }))
  const signal = new AbortController()
  const calls = spawn.mock.calls.length
  const answer = codexQuota(codexCalls(), signal.signal)
  await vi.waitFor(() => expect(spawn).toHaveBeenCalledTimes(calls + 1))
  return { stdin, stdout, kill, answer, signal }
}

it('fragt Codex ohne Thread ab und liest die Antwort über mehrere Datenblöcke', async () => {
  const { stdin, stdout, kill, answer } = await start()
  expect(String(stdin.read())).toContain('account/rateLimits/read')
  stdout.write('{"id":1,"result":{}}\n{"id":2,')
  stdout.write('"result":{"rateLimits":{"primary":{"usedPercent":33,"windowDurationMins":300}}}}\n')
  expect(await answer).toMatchObject([{ minutes: 300, used: 33 }])
  expect(kill).toHaveBeenCalledOnce()
})
it('beendet Codex bei übergroßer Antwort und bei Abbruch nur einmal', async () => {
  const { stdout, signal, kill, answer } = await start()
  stdout.write('x'.repeat(524289))
  signal.abort()
  expect(await answer).toEqual([])
  expect(kill).toHaveBeenCalledOnce()
})
