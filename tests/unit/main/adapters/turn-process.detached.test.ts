/** Eine PTY ohne steuerndes Terminal darf nur die belegte eigene Gruppe erreichen. */
import { afterEach, expect, it, vi } from 'vitest'
import { turnProcess } from '@src/main/adapters/turn-process'
import { psProcesses, type ProcessTable } from '@src/main/adapters/node-pty/process-tree'

const platform = vi.hoisted(() => ({ id: 'linux' }))
const native = vi.hoisted(() => ({ stat: vi.fn(), exited: false, getsid: vi.fn(), getpgid: vi.fn() }))
vi.mock('@src/main/adapters/platform', () => ({ platform }))
vi.mock('@src/main/adapters/process-exit', () => ({ processExited: () => native.exited }))
vi.mock('node:fs', () => ({ readFileSync: native.stat }))
vi.mock('@src/main/adapters/process-start', () => ({
  platformStart: () => 'boot:42',
  systemLibrary: () => ({ func: (name: string) => (name.includes('getsid') ? native.getsid : native.getpgid) })
}))
vi.mock('@src/main/adapters/node-pty/process-tree', async (original) => ({
  ...(await original<typeof import('@src/main/adapters/node-pty/process-tree')>()),
  psProcesses: vi.fn()
}))

const pid = process.pid + 10
const root = { pid, pgid: pid, ppid: 1, tty: '?', command: 'agent' }
const child = { ...root, pid: pid + 1, ppid: pid }
const other = { ...root, pid: pid + 2, pgid: pid + 2 }
const stamp = 'boot:42'

function setup() {
  const snapshot = vi.fn<() => Promise<ProcessTable>>().mockResolvedValue([root, child, other])
  const kill = vi.fn()
  vi.mocked(psProcesses).mockReturnValue({ self: process.pid, snapshot, snapshotNow: vi.fn(), kill })
  const proc = { state: 'S', sid: pid, pgid: pid, child: 'S', threads: '1' }
  native.stat.mockImplementation((path: string) => {
    if (path.endsWith('boot_id')) return 'boot'
    const id = Number(path.split('/')[2])
    // Feld 20 ist num_threads, Feld 22 die Startzeit.
    return `${id} (agent (chat)) ${id === pid ? proc.state : proc.child} 1 ${proc.pgid} ${proc.sid} ${'0 '.repeat(13)}${proc.threads} 0 42`
  })
  const host = turnProcess()
  return { host, proc, snapshot, kill, stop: (force = false) => host.stopTerminal!(pid, stamp, force) }
}
afterEach(() => {
  native.exited = false
  platform.id = 'linux'
  vi.useRealTimers()
  vi.resetAllMocks()
})

it('verlangt unter Linux sowohl die eigene Sitzung als auch die eigene Gruppe', async () => {
  const { proc, stop, kill } = setup()
  proc.sid++
  expect(await stop()).toBe(false)
  proc.sid = pid
  proc.pgid++
  expect(await stop()).toBe(false)
  expect(kill).not.toHaveBeenCalled()
})

it('verlangt auch unter macOS die eigene Sitzung und den Gruppenleiter', async () => {
  platform.id = 'darwin'
  const { stop, kill } = setup()
  native.getsid.mockReturnValueOnce(-1).mockReturnValue(pid)
  native.getpgid.mockReturnValueOnce(pid + 1).mockReturnValue(pid)
  expect(await stop()).toBe(false)
  expect(await stop()).toBe(false)
  expect(kill).not.toHaveBeenCalled()
  expect(await stop()).toBe(true)
  expect(kill).toHaveBeenCalledWith({ groups: [pid], pids: [] }, 'SIGHUP')
})

it('erweitert nach dem Verlust der PTY die Zielgruppe auch bei gleichem neuen TTY nicht', async () => {
  const { stop, kill, snapshot } = setup()
  expect(await stop()).toBe(true)
  snapshot.mockResolvedValue([root, child, other].map((row) => ({ ...row, tty: 'pts/2' })))
  expect(await stop(true)).toBe(true)
  expect(kill.mock.calls).toEqual([[{ groups: [pid], pids: [] }, 'SIGHUP'], [{ groups: [pid], pids: [] }]])
})

it('hält die Session einer beendeten Wurzel bis zum letzten lebenden Kind gesperrt', async () => {
  vi.useFakeTimers()
  const { host, stop, kill, proc } = setup()
  expect(await stop()).toBe(true)
  proc.state = 'Z'
  expect(host.exited(pid)).toBe(true)
  expect(host.terminalPending!(pid, stamp)).toBe(true)
  await vi.advanceTimersByTimeAsync(600)
  expect(host.terminalPending!(pid, stamp)).toBe(true)
  expect(await stop(true)).toBe(true)
  expect(kill).toHaveBeenLastCalledWith({ groups: [pid], pids: [] })
  proc.child = 'Z'
  await vi.advanceTimersByTimeAsync(600)
  expect(host.terminalPending!(pid, stamp)).toBe(false)
})

it('behandelt nur den belegten Zustand Z für diese PID als Ende', () => {
  const { host, proc } = setup()
  proc.state = 'T'
  expect(host.exited(pid)).toBe(false)
  native.stat.mockReturnValueOnce('1 (fremd) Z ' + '0 '.repeat(19))
  expect(host.exited(pid)).toBe(false)
  native.stat.mockImplementationOnce(() => {
    throw Error('unlesbar')
  })
  expect(host.exited(pid)).toBe(false)
})

it('löst beim nachgewiesenen PID-Wechsel die abgelöste Gruppe, ohne auf die fremde Gruppe zu warten', async () => {
  const { host, stop, kill } = setup()
  expect(await stop()).toBe(true)
  native.stat.mockImplementation((path: string) =>
    path.endsWith('boot_id') ? 'boot' : `${pid} (neu) S 1 ${pid} ${pid} ${'0 '.repeat(15)}43`
  )
  expect(host.terminalPending!(pid, stamp)).toBe(false)
  expect(await stop(true)).toBe(false)
  expect(kill).toHaveBeenCalledTimes(1)
})

it('erfordert auch vor der Eskalation den Sitzungsnachweis der abgelösten Wurzel', async () => {
  const { proc, stop, kill } = setup()
  expect(await stop()).toBe(true)
  proc.sid++
  await stop(true)
  expect(kill).toHaveBeenCalledTimes(1)
})

it.each(['2', '0', '?'])('gibt eine Wurzel im Zustand Z mit num_threads=%s nicht frei', (threads) => {
  const { host, proc } = setup()
  proc.state = 'Z'
  proc.threads = threads
  expect(host.exited(pid)).toBe(false)
  proc.threads = '1'
  expect(host.exited(pid)).toBe(true)
})

it('begrenzt unter macOS beide Signale bei gleichem Terminalnamen auf belegte Gruppen der eigenen Sitzung', async () => {
  platform.id = 'darwin'
  const { stop, kill, snapshot } = setup()
  const tty = 'ttys010'
  // Der Gruppenleiter des eigenen Jobs ist bereits weg, das Mitglied bleibt.
  const job = { ...child, pgid: pid + 3, tty }
  const foreign = { ...other, tty }
  const hidden = { ...other, pid: pid + 4, pgid: pid + 4, tty }
  snapshot.mockResolvedValue([{ ...root, tty }, job, foreign, hidden])
  native.getsid.mockImplementation((id: number) => {
    if (id === foreign.pid) return foreign.pid
    if (id === hidden.pid) return -1
    return pid
  })
  native.getpgid.mockImplementation((id: number) => (id === job.pid ? job.pgid : id))
  expect(await stop()).toBe(true)
  expect(kill).toHaveBeenCalledWith({ groups: [pid, job.pgid], pids: [] }, 'SIGHUP')
  // Die Prozessliste zeigt noch den alten Job, sein Mitglied gehört inzwischen einer anderen Gruppe an.
  native.getpgid.mockImplementation((id: number) => id)
  expect(await stop(true)).toBe(true)
  expect(kill).toHaveBeenLastCalledWith({ groups: [pid], pids: [] })
})

it('verlangt unter macOS trotz sichtbarem Terminal den Sitzungsnachweis der Wurzel vor jedem Signal', async () => {
  platform.id = 'darwin'
  const { stop, kill, snapshot } = setup()
  snapshot.mockResolvedValue([{ ...root, tty: 'ttys010' }])
  native.getpgid.mockReturnValue(pid)
  native.getsid.mockReturnValue(-1)
  expect(await stop()).toBe(false)
  expect(kill).not.toHaveBeenCalled()
  native.getsid.mockReturnValue(pid)
  expect(await stop()).toBe(true)
  native.getsid.mockReturnValue(pid + 1)
  expect(await stop(true)).toBe(false)
  expect(kill).toHaveBeenCalledTimes(1)
})

it('behält nach dem Ende der Wurzel einen unbelegten Job im Blick und schont eine neu belegte Gruppe', async () => {
  vi.useFakeTimers()
  platform.id = 'darwin'
  const { host, stop, kill, snapshot } = setup()
  const tty = 'ttys010'
  const job = { ...other, tty }
  snapshot.mockResolvedValue([{ ...root, tty }, job])
  native.getsid.mockReturnValue(pid)
  native.getpgid.mockImplementation((id: number) => id)
  expect(await stop()).toBe(true)
  expect(kill).toHaveBeenCalledWith({ groups: [pid, job.pgid], pids: [] }, 'SIGHUP')
  native.exited = true
  snapshot.mockResolvedValue([job])
  native.getsid.mockReturnValue(-1)
  expect(host.terminalPending!(pid, stamp)).toBe(true)
  await vi.advanceTimersByTimeAsync(600)
  expect(host.terminalPending!(pid, stamp)).toBe(true)
  expect(await stop(true)).toBe(false)
  native.getsid.mockReturnValue(job.pid)
  expect(await stop(true)).toBe(false)
  expect(kill).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(600)
  expect(host.terminalPending!(pid, stamp)).toBe(false)
})

it('erreicht nach Wegfall der Wurzel vor der nächsten Abfrage noch den belegten eigenen Job', async () => {
  platform.id = 'darwin'
  const { stop, kill, snapshot } = setup()
  const tty = 'ttys010'
  const job = { ...other, tty }
  snapshot.mockResolvedValue([{ ...root, tty }, job])
  native.getsid.mockReturnValue(pid)
  native.getpgid.mockImplementation((id: number) => id)
  expect(await stop()).toBe(true)
  native.exited = true
  snapshot.mockResolvedValue([{ ...job, tty: '??' }])
  expect(await stop(true)).toBe(true)
  expect(kill).toHaveBeenLastCalledWith({ groups: [job.pgid], pids: [] })
})
