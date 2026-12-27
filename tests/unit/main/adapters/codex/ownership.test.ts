import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { threadId } from '@src/shared/sessions/native-values'
import { open, config, bound, setup } from './test-server'
import { claimThread } from '@src/main/adapters/codex/thread-owner'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const request = parse(nativeStart, { sessionId: open.sessionId, runId: 'one', prompt: 'Test', references: [], config })
it('verlangt vor einem schreibenden Turn einen Beleg und entfernt ihn erst nach dem Abschluss', async () => {
  const { provider, runtime, emit, latest } = setup(true)
  const dispose = vi.fn()
  const mark = vi.fn(async () => ({ dispose }))
  runtime.markWriter = mark
  await provider.open(open, emit)
  expect(mark).not.toHaveBeenCalled()
  await provider.start({ ...request, config: { ...request.config, profile: 'approval' } })
  expect(mark).toHaveBeenCalledExactlyOnceWith(open.cwd, 'thread')
  expect(dispose).not.toHaveBeenCalled()
  latest().send('turn/completed', { ...bound, turn: { id: 'turn', status: 'completed' } })
  expect(dispose).toHaveBeenCalledOnce()
  provider.dispose()
})
it('lehnt einen Schreibstart ohne Beleg vor dem Versand ab und lässt Lesen zu', async () => {
  const { provider, runtime, emit, latest } = setup(true)
  runtime.markWriter = async () => undefined
  await provider.open(open, emit)
  expect(await provider.start({ ...request, config: { ...request.config, profile: 'approval' } })).toEqual({
    reason: 'busy'
  })
  expect(latest().sent.some((m) => m['method'] === 'turn/start')).toBe(false)
  expect(await provider.start(request)).toEqual({ value: true })
  provider.dispose()
})
const resume = { ...open, threadId: parse(threadId, 'thread'), sequence: 2, lastRun: null }
function pendingExit() {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { resolve, promise }
}
it('hält bei Kanalverlust bis zum bestätigten Prozessende und ignoriert alte Ereignisse', async () => {
  const { provider, connect, runtime, latest, events, emit } = setup()
  const exit = pendingExit()
  runtime.exited = exit.promise
  await provider.open(open, emit)
  await provider.start(request)
  const old = latest()
  old.end()
  const closing = provider.close(open.sessionId)
  expect(await provider.resume(resume, emit)).toEqual({ reason: 'busy' })
  expect(connect).toHaveBeenCalledOnce()
  expect(old.pipe.close).toHaveBeenCalledOnce()
  exit.resolve()
  expect(await closing).toEqual({ value: true })
  expect(await provider.resume(resume, emit)).toHaveProperty('value.phase', 'free')
  old.send('turn/completed', { ...bound, turn: { id: 'turn', status: 'completed' } })
  expect(events.map((e) => e.kind)).toEqual(['started', 'connection-lost'])
  expect(latest().sent.some((m) => m['method'] === 'turn/start')).toBe(false)
  provider.dispose()
})

it('gibt auch nach Ablauf der Wartezeit keinen zweiten Prozess frei', async () => {
  vi.useFakeTimers()
  const { provider, connect, runtime, emit, rotate } = setup()
  const exit = pendingExit()
  runtime.exited = exit.promise
  try {
    await provider.open(open, emit)
    rotate()
    const start = provider.start(request)
    await vi.advanceTimersByTimeAsync(2100)
    expect(await start).toEqual({ reason: 'connection-lost' })
    const closed = provider.close(open.sessionId)
    expect(await provider.resume(resume, emit)).toEqual({ reason: 'busy' })
    expect(connect).toHaveBeenCalledOnce()
    exit.resolve()
    expect(await closed).toEqual({ value: true })
  } finally {
    exit.resolve()
    provider.dispose()
    vi.useRealTimers()
  }
})

it('prüft im isolierten Profil die alte PID auch nach einem Absturz, getrennt je Thread', async () => {
  const home = await mkdtemp(join(tmpdir(), 'minimap-codex-owner-'))
  const child = spawn(process.execPath, ['-e', 'process.stdin.resume()'], { cwd: home, env: {}, windowsHide: true })
  const exited = once(child, 'close')
  const never = new Promise<void>(() => {})
  try {
    await once(child, 'spawn')
    expect(await claimThread(home, 'A', child.pid, never)).toBe(true)
    expect(await claimThread(home, 'B', process.pid, never)).toBe(true)
    const denied = pendingExit()
    expect(await claimThread(home, 'A', process.pid, denied.promise)).toBe(false)
    denied.resolve()
    child.stdin.end()
    await exited
    await vi.waitFor(async () => expect(await claimThread(home, 'A', process.pid, Promise.resolve())).toBe(true))
  } finally {
    child.stdin.end()
    await exited
    await rm(home, { recursive: true, force: true, maxRetries: 3 })
  }
})

it('wartet auch beim Zugangswechsel auf das alte Prozessende', async () => {
  const { provider, connect, runtime, latest, emit, rotate } = setup()
  const exit = pendingExit()
  runtime.exited = exit.promise
  await provider.open(open, emit)
  const old = latest()
  rotate()
  const start = provider.start(request)
  await vi.waitFor(() => expect(old.pipe.close).toHaveBeenCalledOnce())
  expect(connect).toHaveBeenCalledOnce()
  exit.resolve()
  expect(await start).toEqual({ value: true })
  expect(connect).toHaveBeenCalledTimes(2)
  provider.dispose()
})

it.each([
  { status: { type: 'active' } },
  { status: { type: 'notLoaded' } },
  { status: undefined },
  { turns: [{ status: 'inProgress' }] },
  { turns: [{ status: 'unbekannt' }] }
])('blockiert bei ungesichertem Zustand des Anbieters (%j)', async (thread) => {
  const { provider, runtime, latest, emit } = setup()
  runtime.thread = thread
  expect(await provider.resume(resume, emit)).toEqual({ reason: 'unclear' })
  expect(latest().sent.some((m) => m['method'] === 'turn/start')).toBe(false)
  provider.dispose()
})
