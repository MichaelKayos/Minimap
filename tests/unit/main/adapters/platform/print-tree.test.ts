import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { runPrint } from '@src/main/adapters/platform/claude-print-process'

// Beide Systeme überall prüfen: Start und Signal sind ersetzt, es läuft kein Prozess (cli-aufrufe/47).
const spawn = vi.hoisted(() => vi.fn())
vi.mock('node:child_process', async (original) => ({
  ...(await original<typeof import('node:child_process')>()),
  spawn
}))

function fakeChild(pid: number) {
  return Object.assign(new EventEmitter(), {
    pid,
    exitCode: null as number | null,
    signalCode: null,
    stdin: null,
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    kill: vi.fn(),
    unref: vi.fn()
  })
}

let child: ReturnType<typeof fakeChild>
const env = { PATH: '/bin', EIGENE_VARIABLE: 'bleibt' }

beforeEach(() => {
  vi.useFakeTimers()
  child = fakeChild(4711)
  spawn.mockReset().mockReturnValueOnce(child)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function start(windows: boolean) {
  const controller = new AbortController()
  const result = runPrint(
    'agy',
    ['--print=x'],
    { env, windows, signal: controller.signal, deadline: Date.now() + 60_000 },
    vi.fn()
  )
  return { controller, result }
}

it('startet ohne Eingabe mit geschlossenem stdin und der Umgebung, wie der Anbieter sie gibt', async () => {
  const { result } = start(true)
  expect(spawn).toHaveBeenCalledExactlyOnceWith(
    'agy',
    ['--print=x'],
    expect.objectContaining({ env, detached: false, stdio: ['ignore', 'pipe', 'pipe'] })
  )
  child.emit('close', 0)
  expect(await result).toEqual({ exitCode: 0, stderr: '' })
})

it.each([
  { end: 'Abbruch', reason: 'canceled' },
  { end: 'Zeitlimit', reason: 'timeout' }
])('beendet unter Unix beim $end die ganze Gruppe', async ({ reason }) => {
  const kill = vi.spyOn(process, 'kill').mockReturnValue(true)
  const { controller, result } = start(false)
  expect(spawn.mock.calls[0]?.[2]).toMatchObject({ detached: true })
  if (reason === 'canceled') controller.abort()
  else vi.advanceTimersByTime(60_000)
  expect(kill).toHaveBeenCalledExactlyOnceWith(-4711, 'SIGKILL')
  child.emit('close', null)
  expect(await result).toEqual({ reason })
})

it('meldet unter Unix unclear, wenn das Signal an die Gruppe scheitert', async () => {
  vi.spyOn(process, 'kill').mockImplementation(() => {
    throw new Error('ESRCH')
  })
  const { controller, result } = start(false)
  controller.abort()
  child.emit('close', null)
  expect(await result).toEqual({ reason: 'unclear' })
})

it('meldet unclear, wenn das Ende nach dem Signal ausbleibt', async () => {
  vi.spyOn(process, 'kill').mockReturnValue(true)
  const { controller, result } = start(false)
  controller.abort()
  await vi.advanceTimersByTimeAsync(2_000)
  expect(await result).toEqual({ reason: 'unclear' })
})

it.each([
  { code: 0, reason: 'canceled' },
  { code: 1, reason: 'unclear' }
])('beendet unter Windows den Baum mit taskkill, Exit-Code $code ist $reason', async ({ code, reason }) => {
  const taskkill = fakeChild(1)
  spawn.mockReturnValueOnce(taskkill)
  const { controller, result } = start(true)
  controller.abort()
  expect(spawn.mock.lastCall?.[1]).toEqual(['/pid', '4711', '/T', '/F'])
  taskkill.emit('exit', code)
  child.emit('close', 1)
  expect(await result).toEqual({ reason })
})

it('ruft taskkill nicht für ein schon beendetes Kind auf, dessen PID neu vergeben sein kann', async () => {
  const { controller, result } = start(true)
  child.exitCode = 0
  controller.abort()
  expect(spawn).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(5_000)
  expect(await result).toEqual({ reason: 'unclear' })
})
