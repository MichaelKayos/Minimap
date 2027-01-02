/** Der Prozessbaum im Unix-Adapter (terminal/25, terminal/54): Momentaufnahme, Signale, Beenden der App. */
import { describe, expect, it, vi } from 'vitest'
import type { PtyExit, PtyProcessTree } from '@src/main/ports/pty'
import { SESSION_KILL_AFTER_MS, unixPty, type NodePtySpawn } from '@src/main/adapters/node-pty/unix'
import type { KillTargets, ProcessRow, UnixProcesses } from '@src/main/adapters/node-pty/process-tree'
import { fakeNodePty, request } from './unix-fakes'

const row = (pid: number, ppid: number, pgid: number, tty: string): ProcessRow => ({
  pid,
  ppid,
  pgid,
  tty,
  command: ''
})

/**
 * Die Prozesse um ein Terminal mit PID 500: ein Job in eigener Gruppe (510), ein
 * Prozess ohne Elternteil am Terminal (530) und ein gelöster Dienst (520).
 * Minimap ist 400.
 */
const TABLE = [
  row(400, 1, 400, '?'),
  row(500, 400, 500, 'pts/3'),
  row(510, 500, 510, 'pts/3'),
  row(520, 500, 520, '?'),
  row(530, 1, 500, 'pts/3')
]
const SESSION_TARGETS: KillTargets = { groups: [500, 510], pids: [] }
const DESCENDANT_TARGETS: KillTargets = { groups: [], pids: [500, 510] }

/** Die Prozesse des Systems für den Adapter: Momentaufnahmen auf Zuruf und was SIGKILL bekam. */
function fakeProcesses() {
  const calls: { snapshots: number; snapshotsNow: number; killed: KillTargets[] } = {
    snapshots: 0,
    snapshotsNow: 0,
    killed: []
  }
  let answer!: () => void
  const processes: UnixProcesses = {
    self: 400,
    snapshot() {
      calls.snapshots++
      return new Promise((resolve) => (answer = () => resolve(TABLE)))
    },
    snapshotNow() {
      calls.snapshotsNow++
      return TABLE
    },
    kill: (targets) => void calls.killed.push(targets)
  }
  return { processes, calls, answer: () => answer() }
}

/** Ein Terminal mit PID 500, wie node-pty es anlegt, und die Prozesse um es herum. */
function setupSession(tree: PtyProcessTree = 'session') {
  const node = fakeNodePty()
  const spawn: NodePtySpawn = (...args) => Object.assign(node.spawn(...args), { pid: 500 })
  const system = fakeProcesses()
  const port = unixPty({ error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }, spawn, system.processes)
  const pty = port.spawn({ ...request, tree })
  const exits: PtyExit[] = []
  pty.onExit((exit) => exits.push(exit))
  return { node, system, port, pty, exits }
}

it('eskaliert beim manuellen Beenden erst auf ausdrückliche Bestätigung', async () => {
  const { system, pty } = setupSession()
  pty.kill('hangup', true)
  system.answer()
  await vi.waitFor(() => expect(system.calls.killed).toEqual([SESSION_TARGETS]))
  expect(system.calls.snapshots).toBe(1)
  pty.kill('force', true)
  await vi.waitFor(() => expect(system.calls.snapshots).toBe(2))
  system.answer()
  await vi.waitFor(() => expect(system.calls.killed).toEqual([SESSION_TARGETS, SESSION_TARGETS]))
})

describe('Prozessbaum unter Unix (terminal/25)', () => {
  it('erst die Momentaufnahme, dann SIGHUP an die Shell, nach 1 s SIGKILL an jede Gruppe', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, pty } = setupSession()
      pty.kill('hangup')
      expect(system.calls.snapshots).toBe(1)
      expect(node.calls.kill).toEqual([])
      system.answer()
      await vi.advanceTimersByTimeAsync(0)
      expect(node.calls.kill).toEqual(['SIGHUP'])
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS - 1)
      expect(system.calls.killed).toEqual([])
      await vi.advanceTimersByTimeAsync(1)
      expect(system.calls.killed).toEqual([SESSION_TARGETS])
    } finally {
      vi.useRealTimers()
    }
  })

  it('descendants (Session- und Start-Terminal): nach 1 s SIGKILL nur an die Nachkommen am Terminal, je PID', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, pty } = setupSession('descendants')
      pty.kill('terminate')
      system.answer()
      await vi.advanceTimersByTimeAsync(0)
      expect(node.calls.kill).toEqual(['SIGTERM'])
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS)
      expect(system.calls.killed).toEqual([DESCENDANT_TARGETS])
    } finally {
      vi.useRealTimers()
    }
  })

  it('endet die Shell schon auf SIGHUP, bekommt die Sitzung trotzdem nach 1 s SIGKILL', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, pty, exits } = setupSession()
      pty.kill('terminate')
      system.answer()
      await vi.advanceTimersByTimeAsync(0)
      node.emit('exit', { exitCode: 0, signal: 15 })
      expect(exits).toMatchObject([{ kind: 'exited', killed: true }])
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS)
      expect(system.calls.killed).toEqual([SESSION_TARGETS])
    } finally {
      vi.useRealTimers()
    }
  })

  it('force: SIGKILL an die Shell und sofort an jede Gruppe, ohne zweites Mal nach 1 s', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, pty } = setupSession()
      pty.kill('hangup')
      pty.kill('force')
      expect(system.calls.snapshots).toBe(1)
      system.answer()
      await vi.advanceTimersByTimeAsync(0)
      expect(node.calls.kill).toEqual(['SIGHUP', 'SIGKILL'])
      expect(system.calls.killed).toEqual([SESSION_TARGETS])
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS)
      expect(system.calls.killed).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('endet das Terminal von selbst, bleibt, was es gestartet hat: keine Momentaufnahme, kein SIGKILL', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, port } = setupSession()
      node.emit('exit', { exitCode: 0 })
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS * 2)
      port.shutdown()
      expect(system.calls).toEqual({ snapshots: 0, snapshotsNow: 0, killed: [] })
    } finally {
      vi.useRealTimers()
    }
  })

  it('shutdown: Momentaufnahme sofort, SIGHUP an die Shell, gleich danach SIGKILL an jede Gruppe, Ende host-lost', () => {
    const { node, system, port, exits } = setupSession()
    port.shutdown()
    expect(system.calls.snapshotsNow).toBe(1)
    expect(node.calls.kill).toEqual(['SIGHUP'])
    expect(system.calls.killed).toEqual([SESSION_TARGETS])
    expect(exits).toEqual([{ kind: 'host-lost' }])
  })

  it('shutdown mit vielen Terminals: eine Momentaufnahme für alle', () => {
    const node = fakeNodePty()
    const spawn: NodePtySpawn = (...args) => Object.assign(node.spawn(...args), { pid: 500 })
    const system = fakeProcesses()
    const port = unixPty({ error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }, spawn, system.processes)
    port.spawn({ ...request, tree: 'session' })
    port.spawn({ ...request, tree: 'descendants' })
    port.spawn({ ...request, tree: 'session' })
    port.shutdown()
    expect(system.calls.snapshotsNow).toBe(1)
    expect(system.calls.killed).toEqual([SESSION_TARGETS, DESCENDANT_TARGETS, SESSION_TARGETS])
  })

  it('nach beginQuit: endet die Shell von selbst, bekommen ihre Gruppen bei shutdown trotzdem SIGKILL, ohne neue Momentaufnahme (terminal/54)', () => {
    const { node, system, port } = setupSession()
    port.beginQuit()
    expect(system.calls.snapshotsNow).toBe(1)
    node.emit('exit', { exitCode: 0 })
    port.shutdown()
    expect(system.calls.snapshotsNow).toBe(1)
    expect(node.calls.kill).toEqual([])
    expect(system.calls.killed).toEqual([SESSION_TARGETS])
  })

  it('nach beginQuit, descendants: SIGKILL nur an die Nachkommen am Terminal, nie an den gelösten Dienst (terminal/54, entschieden 2026-12-10)', () => {
    const { node, system, port } = setupSession('descendants')
    port.beginQuit()
    node.emit('exit', { exitCode: 0 })
    port.shutdown()
    expect(system.calls.killed).toEqual([DESCENDANT_TARGETS])
  })

  it('nach beginQuit: lebt das Terminal bei shutdown noch, zählt auch die neue Momentaufnahme; SIGKILL nur einmal', () => {
    const { node, system, port, exits } = setupSession()
    port.beginQuit()
    port.shutdown()
    expect(system.calls.snapshotsNow).toBe(2)
    expect(node.calls.kill).toEqual(['SIGHUP'])
    expect(system.calls.killed).toEqual([SESSION_TARGETS])
    expect(exits).toEqual([{ kind: 'host-lost' }])
  })

  it('ein Terminal, das vor beginQuit von selbst endete, berührt beginQuit und shutdown nicht', () => {
    const { node, system, port } = setupSession()
    node.emit('exit', { exitCode: 0 })
    port.beginQuit()
    port.shutdown()
    expect(system.calls).toEqual({ snapshots: 0, snapshotsNow: 0, killed: [] })
  })

  it('beginQuit, dann hangup beim Trennen: SIGKILL nach 1 s, shutdown danach ohne zweites', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, port, pty } = setupSession('descendants')
      port.beginQuit()
      pty.kill('hangup')
      system.answer()
      await vi.advanceTimersByTimeAsync(0)
      expect(node.calls.kill).toEqual(['SIGHUP'])
      node.emit('exit', { exitCode: 0, signal: 1 })
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS)
      expect(system.calls.killed).toEqual([DESCENDANT_TARGETS])
      port.shutdown()
      expect(system.calls.killed).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('shutdown wartet nicht auf die Sekunde einer beendeten Sitzung: Sie bekommt SIGKILL im Aufruf, nur einmal, ohne neue Momentaufnahme', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, port, pty } = setupSession()
      pty.kill('hangup')
      system.answer()
      await vi.advanceTimersByTimeAsync(0)
      node.emit('exit', { exitCode: 0, signal: 1 })
      port.shutdown()
      expect(system.calls.killed).toEqual([SESSION_TARGETS])
      expect(system.calls.snapshotsNow).toBe(0)
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS)
      expect(system.calls.killed).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })
})

it('wartet nach dem sanften Ende der Wurzel auch auf den letzten Job', async () => {
  vi.useFakeTimers()
  try {
    const { node, system, pty, exits } = setupSession()
    const snapshot = vi.spyOn(system.processes, 'snapshot').mockResolvedValue(TABLE)
    const signal = vi.spyOn(system.processes, 'kill')
    pty.kill('hangup', true)
    await vi.advanceTimersByTimeAsync(0)
    expect(signal).toHaveBeenCalledWith(SESSION_TARGETS, 'SIGHUP')
    snapshot.mockResolvedValue(TABLE.filter((row) => row.pid === 510))
    node.emit('exit', { exitCode: 0 })
    await vi.advanceTimersByTimeAsync(10000)
    expect(signal).toHaveBeenCalledOnce()
    expect(exits).toHaveLength(0)
    pty.kill('force')
    await vi.advanceTimersByTimeAsync(0)
    expect(signal).toHaveBeenLastCalledWith({ groups: [510], pids: [] })
    snapshot.mockResolvedValue([])
    await vi.advanceTimersByTimeAsync(300)
    expect(exits).toHaveLength(1)
  } finally {
    vi.useRealTimers()
  }
})

it('sendet ohne Prozessliste kein Signal an eine unvollständige Gruppe', async () => {
  const { system, pty } = setupSession()
  vi.spyOn(system.processes, 'snapshot').mockResolvedValue(undefined)
  pty.kill('hangup', true)
  await Promise.resolve()
  expect(system.calls.killed).toEqual([])
})

it('behält beim Wechsel von manuellem Hangup zu Terminate dieselbe Gruppe ohne automatische Eskalation', async () => {
  vi.useFakeTimers()
  try {
    const { node, system, pty } = setupSession()
    const signal = vi.spyOn(system.processes, 'kill')
    pty.kill('hangup', true)
    pty.kill('terminate', true)
    expect(system.calls.snapshots).toBe(1)
    system.answer()
    await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS * 2)
    expect(signal).toHaveBeenCalledOnce()
    expect(signal).toHaveBeenCalledWith(SESSION_TARGETS, 'SIGHUP')
    expect(node.calls.kill).toEqual([])
  } finally {
    vi.useRealTimers()
  }
})
