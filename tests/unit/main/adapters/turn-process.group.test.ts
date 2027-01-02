import { expect, it, vi } from 'vitest'
import { psProcesses, type ProcessTable } from '@src/main/adapters/node-pty/process-tree'
import { processExited } from '@src/main/adapters/process-exit'
import { turnProcess } from '@src/main/adapters/turn-process'

// Nur die Betriebssystemgrenze ersetzen. Auswahl der Gruppen und Eskalation laufen wie im Adapter.
const proc = vi.hoisted(() => ({ ticks: 42 }))
vi.mock('@src/main/adapters/platform', () => ({ platform: { id: 'linux' } }))
vi.mock('@src/main/adapters/process-exit', () => ({ processExited: vi.fn() }))
vi.mock('@src/main/adapters/node-pty/process-tree', async (original) => ({
  ...(await original<typeof import('@src/main/adapters/node-pty/process-tree')>()),
  psProcesses: vi.fn()
}))
vi.mock('node:fs', () => ({
  readFileSync: (path: string) =>
    path.endsWith('/boot_id') ? 'boot\n' : `123 (shell (test)) S ${'0 '.repeat(18)}${proc.ticks}`
}))

const pid = process.pid + 10
const stamp = 'boot:42'
const root = { pid, pgid: pid, ppid: 1, tty: 'pts/3', command: 'shell' }

function setup() {
  proc.ticks = 42
  vi.mocked(processExited).mockReturnValue(false)
  const snapshot = vi.fn<() => Promise<ProcessTable | undefined>>().mockResolvedValue([root])
  const kill = vi.fn()
  vi.mocked(psProcesses).mockReturnValue({ self: process.pid, snapshot, snapshotNow: vi.fn(), kill })
  const { stopTerminal, terminalPending } = turnProcess()
  if (!stopTerminal || !terminalPending) throw new Error('Terminalsteuerung fehlt')
  return { snapshot, kill, stopTerminal, terminalPending }
}

it('lehnt geschützte PIDs, unpassende Startwerte und ein sofortiges Force vor der Prozessliste ab', async () => {
  const { stopTerminal, snapshot, kill } = setup()
  for (const id of [1, process.pid]) expect(await stopTerminal(id, stamp, false)).toBe(false)
  for (const value of ['', 'boot:41']) expect(await stopTerminal(pid, value, false)).toBe(false)
  expect(await stopTerminal(pid, stamp, true)).toBe(false)
  expect(snapshot).not.toHaveBeenCalled()
  expect(kill).not.toHaveBeenCalled()
})

it('verlangt einen belegten Gruppenleiter mit steuerndem Terminal', async () => {
  const { stopTerminal, snapshot, kill } = setup()
  for (const rows of [undefined, [], [{ ...root, pgid: pid + 1 }], [{ ...root, tty: '?' }]]) {
    snapshot.mockResolvedValueOnce(rows)
    expect(await stopTerminal(pid, stamp, false)).toBe(false)
  }
  expect(kill).not.toHaveBeenCalled()
})

it('prüft den Startwert nach der asynchronen Prozessliste erneut', async () => {
  const { stopTerminal, kill } = setup()
  const accepted = stopTerminal(pid, stamp, false)
  proc.ticks++
  expect(await accepted).toBe(false)
  expect(kill).not.toHaveBeenCalled()
})

it('registriert bei parallelen Anfragen nur ein Ende und eskaliert erst auf ausdrückliche Anforderung', async () => {
  const { stopTerminal, terminalPending, kill } = setup()
  const start = () => stopTerminal(pid, stamp, false)
  expect(await Promise.all([start(), start()])).toEqual([true, false])
  expect(await start()).toBe(true)
  expect(terminalPending(pid, stamp)).toBe(true)
  expect(kill).toHaveBeenCalledOnce()
  expect(kill).toHaveBeenCalledWith({ groups: [pid], pids: [] }, 'SIGHUP')
  expect(await stopTerminal(pid, stamp, true)).toBe(true)
  expect(kill).toHaveBeenCalledTimes(2)
  expect(kill).toHaveBeenLastCalledWith({ groups: [pid], pids: [] })
})

it('schont eine neu belegte PID bei Force und gibt die alte Session nach dem Gruppenende frei', async () => {
  const { stopTerminal, terminalPending, snapshot, kill } = setup()
  expect(await stopTerminal(pid, stamp, false)).toBe(true)
  proc.ticks++
  await stopTerminal(pid, stamp, true)
  expect(kill).toHaveBeenCalledOnce()
  snapshot.mockResolvedValue([])
  expect(terminalPending(pid, stamp)).toBe(true)
  await vi.waitFor(() => expect(terminalPending(pid, stamp)).toBe(false))
})

it('meldet einen fehlenden Beleg unmittelbar vor SIGHUP und erlaubt einen neuen Versuch', async () => {
  const { stopTerminal, terminalPending, kill } = setup()
  const requested = stopTerminal(pid, stamp, false)
  // Nach dem ersten Prozessabgleich, noch vor der letzten Prüfung beim Senden.
  await Promise.resolve()
  proc.ticks = NaN
  expect(await requested).toBe(false)
  expect(kill).not.toHaveBeenCalled()
  expect(terminalPending(pid, stamp)).toBe(false)
  proc.ticks = 42
  expect(await stopTerminal(pid, stamp, false)).toBe(true)
  expect(kill).toHaveBeenCalledOnce()
})

it('meldet eine fehlende Prozessliste oder Startzeit beim harten Stopp als nicht gesendet', async () => {
  const { stopTerminal, snapshot, kill } = setup()
  expect(await stopTerminal(pid, stamp, false)).toBe(true)
  snapshot.mockResolvedValueOnce(undefined)
  expect(await stopTerminal(pid, stamp, true)).toBe(false)
  proc.ticks = NaN
  expect(await stopTerminal(pid, stamp, true)).toBe(false)
  expect(kill).toHaveBeenCalledOnce()
  proc.ticks = 42
  expect(await stopTerminal(pid, stamp, true)).toBe(true)
  expect(kill).toHaveBeenCalledTimes(2)
})
