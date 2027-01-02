/** Echte Konvertierung und Lebensdauer der Handles, nur die Systemaufrufe ersetzt. */
import { afterEach, expect, it, vi } from 'vitest'
import { platformStart, rememberTerminal } from '@src/main/adapters/process-start'
import { previousTerminal } from '@src/main/adapters/node-pty/win32/previous'
import { turnProcess } from '@src/main/adapters/turn-process'

const platform = vi.hoisted(() => ({ id: 'win32' }))
const native = vi.hoisted(() => ({
  pidInfo: vi.fn(),
  open: vi.fn(),
  times: vi.fn(),
  close: vi.fn(),
  createEvent: vi.fn(),
  openEvent: vi.fn(),
  set: vi.fn(),
  wait: vi.fn()
}))
vi.mock('@src/main/adapters/platform', () => ({ platform }))
vi.mock('node:module', () => ({
  createRequire: () => () => ({
    load: () => ({
      func(declaration: string) {
        const functions = {
          proc_pidinfo: native.pidInfo,
          OpenProcess: native.open,
          GetProcessTimes: native.times,
          CloseHandle: native.close,
          CreateEventW: native.createEvent,
          OpenEventW: native.openEvent,
          SetEvent: native.set,
          WaitForSingleObject: native.wait
        }
        return Object.entries(functions).find(([name]) => declaration.includes(name))?.[1]
      }
    })
  })
}))

const pid = process.pid + 100
const filetime = 133_000_000_000_000_123n
function windows() {
  platform.id = 'win32'
  native.open.mockReturnValue(81)
  native.wait.mockReturnValue(258)
  native.times.mockImplementation((_: number, file: Buffer) => file.writeBigUInt64LE(filetime))
  return turnProcess()
}

afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
})

it('erhält alle 100-Nanosekunden des Windows-Starts und schließt den Handle auch bei Lesefehlern', () => {
  const host = windows()
  native.close.mockClear()
  expect(host.startOf?.(pid)).toBe('win32:' + filetime)
  native.times.mockReturnValueOnce(0).mockImplementationOnce(() => {
    throw Error('unlesbar')
  })
  expect(host.startOf?.(pid)).toBeUndefined()
  expect(host.startOf?.(pid)).toBeUndefined()
  expect(native.close).toHaveBeenCalledTimes(3)
  native.open.mockReturnValue(null)
  expect(host.startOf?.(pid)).toBeUndefined()
  expect(native.close).toHaveBeenCalledTimes(3)
})

it.each([0, 0xffffffff])('übernimmt keinen Windows-Start bei Prozessende oder unbekanntem Zustand (%i)', (state) => {
  const host = windows()
  native.wait.mockReturnValueOnce(state)
  expect(host.startOf!(pid)).toBeUndefined()
  expect(native.wait).toHaveBeenLastCalledWith(81, 0)
  expect(native.close).toHaveBeenLastCalledWith(81)
})

it('nimmt auf macOS nur die vollständige Auskunft zur angefragten PID mit gültigem Mikrosekundenanteil', () => {
  platform.id = 'darwin'
  const host = turnProcess()
  function reply(found: number, micros: bigint) {
    native.pidInfo.mockImplementationOnce((_: number, __: number, ___: number, data: Buffer) => {
      data.writeUInt32LE(found, 12)
      data.writeBigUInt64LE(1234567890n, 120)
      return data.writeBigUInt64LE(micros, 128)
    })
  }
  reply(pid, 123n)
  expect(host.startOf?.(pid)).toBe('darwin:1234567890000123')
  reply(pid + 1, 123n)
  expect(host.startOf?.(pid)).toBeUndefined()
  reply(pid, 1_000_000n)
  expect(host.startOf?.(pid)).toBeUndefined()
  expect(host.startOf?.(pid)).toBeUndefined()
})

function fakeEvents() {
  vi.useFakeTimers()
  const events = new Map<string, boolean>()
  const manual = new Set<string>()
  native.createEvent.mockImplementation((_: unknown, reset: number, initial: number, name: string) => {
    if (reset) manual.add(name)
    events.set(name, !!initial)
    return name
  })
  native.set.mockImplementation((name: string) => events.set(name, true))
  native.openEvent.mockImplementation((_: number, _inherit: number, name: string) => events.has(name) && name)
  native.wait.mockImplementation((name: string) => {
    if (!events.get(name)) return 258
    if (!manual.has(name)) events.set(name, false)
    return 0
  })
  return events
}

it('erreicht nur die alte Job-Instanz und erst nach der sanften Anfrage das harte Ende', async () => {
  const host = windows()
  const events = fakeEvents()
  const signal = vi.fn()
  const { stamp, dispose } = previousTerminal(pid, signal)!
  const forget = rememberTerminal(pid, stamp)
  expect(host.startOf!(pid)).toBe(stamp)
  forget()
  expect(host.startOf!(pid)).not.toBe(stamp)
  expect(host.startOf!(pid, stamp)).toBe(stamp)
  expect(await host.stopTerminal!(pid, stamp, true)).toBe(false)
  expect(await host.stopTerminal!(pid + 1, stamp, false)).toBe(false)
  expect(await host.stopTerminal!(pid, stamp, false)).toBe(true)
  vi.advanceTimersByTime(600)
  expect(signal.mock.calls).toEqual([[false]])
  expect(host.terminalPending!(pid, stamp)).toBe(true)
  expect(await host.stopTerminal!(pid, stamp, true)).toBe(true)
  vi.advanceTimersByTime(200)
  expect(signal.mock.calls).toEqual([[false], [true]])
  dispose()
  events.clear()
  expect(host.terminalPending!(pid, stamp)).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
})

it('erreicht bei neuer Startzeit, ungültigem Beleg oder geschlossenem Ereignis keinen Job', async () => {
  const host = windows()
  const events = fakeEvents()
  const signal = vi.fn()
  const { stamp, dispose } = previousTerminal(pid, signal)!
  native.times.mockImplementationOnce((_: number, file: Buffer) => file.writeBigUInt64LE(filetime + 1n))
  expect(await host.stopTerminal!(pid, stamp, false)).toBe(false)
  expect(await host.stopTerminal!(pid, 'win32:' + filetime, false)).toBe(false)
  expect(await host.stopTerminal!(process.pid, stamp, false)).toBe(false)
  events.clear()
  expect(await host.stopTerminal!(pid, stamp, false)).toBe(false)
  expect(await host.stopTerminal!(pid, stamp, true)).toBe(false)
  expect(native.set).not.toHaveBeenCalled()
  dispose()
})

it('räumt ein einzelnes Ereignis bei einem Fehler wieder auf und behandelt eine fehlende API als unlesbar', () => {
  windows()
  native.close.mockClear()
  native.createEvent.mockReturnValueOnce(99).mockReturnValueOnce(null)
  expect(previousTerminal(pid, vi.fn())).toBeUndefined()
  expect(native.close).toHaveBeenCalledWith(99)
  native.open.mockImplementation(() => {
    throw Error('fehlt')
  })
  expect(platformStart(pid, 'win32')).toBeUndefined()
})

it('wartet nach einem weiteren Kernwechsel auch ohne Wurzel auf den alten Job und verlangt erneut beide Entscheidungen', async () => {
  const first = windows()
  const events = fakeEvents()
  const signal = vi.fn()
  const { stamp, dispose } = previousTerminal(pid, signal)!
  expect(await first.stopTerminal!(pid, stamp, false)).toBe(true)
  vi.advanceTimersByTime(400)
  native.open.mockReturnValue(null)
  const next = turnProcess()
  expect(next.terminalPending!(pid, stamp)).toBe(true)
  expect(await next.stopTerminal!(pid, stamp, true)).toBe(false)
  expect(await next.stopTerminal!(pid, stamp, false)).toBe(true)
  vi.advanceTimersByTime(400)
  expect(signal.mock.calls).toEqual([[false]])
  expect(await next.stopTerminal!(pid, stamp, true)).toBe(true)
  vi.advanceTimersByTime(400)
  expect(signal.mock.calls).toEqual([[false], [true]])
  dispose()
  events.clear()
  expect(next.terminalPending!(pid, stamp)).toBe(false)
})

it('behält beim lokalen Stopp die Markierung ohne erneute Zustellung von Strg+C', async () => {
  windows()
  fakeEvents()
  const signal = vi.fn()
  const job = previousTerminal(pid, signal)!
  job.markStopped()
  vi.advanceTimersByTime(600)
  const next = turnProcess()
  expect(next.terminalPending!(pid, job.stamp)).toBe(true)
  expect(await next.stopTerminal!(pid, job.stamp, false)).toBe(true)
  vi.advanceTimersByTime(200)
  expect(signal).not.toHaveBeenCalled()
  job.dispose()
})
