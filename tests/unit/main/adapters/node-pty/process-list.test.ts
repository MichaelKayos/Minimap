import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import table from '@fixtures/shell-program/process-lists.json'
import { sharedProcessList, type ListProcesses } from '@src/main/adapters/node-pty/process-list'
import { parseProcessTable, processesBelow, type UnixProcesses } from '@src/main/adapters/node-pty/process-tree'
import { unixPty, type NodePtySpawn } from '@src/main/adapters/node-pty/unix'
import { shellProgram } from '@src/shared/terminal/shell-program'

/** Kein Baum, der beendet würde (terminal/25): Diese Tests fragen nur nach Prozessen. */
const noGroups: UnixProcesses = { self: 1, snapshot: async () => [], snapshotNow: () => [], kill() {} }

describe('Prozesse unter der Shell aus der Prozessliste (fixtures/shell-program, terminal/49)', () => {
  it.each(table.cases)('$system: $note', ({ ps, shellPid, expected, program }) => {
    const below = processesBelow(parseProcessTable(ps.join('\n')), shellPid, 'session', 1)
    expect(below.map(({ command }) => command)).toEqual(expected)
    expect(shellProgram(below)).toEqual(program)
  })

  it('überliest unlesbare Zeilen und einen Kreis in der Liste', () => {
    const rows = parseProcessTable(
      'kaputt\n  10   1  10 pts/1 zsh\n  11  12  11 pts/1 a\n  12  11  11 pts/1 b\n  13  10  13 pts/1 make\n'
    )
    expect(rows).toHaveLength(4)
    expect(processesBelow(rows, 10, 'descendants', 1)).toEqual([{ command: 'make' }])
    expect(processesBelow(rows, 11, 'descendants', 1)).toEqual([{ command: 'b' }])
  })

  it('viele Fragen zugleich teilen sich ein ps; wer danach fragt, bekommt ein neues', async () => {
    let answer!: (text: string | undefined) => void
    const list = vi.fn<ListProcesses>(() => new Promise((resolve) => (answer = resolve)))
    const snapshot = sharedProcessList(list)
    const first = snapshot()
    const second = snapshot()
    answer('  5  1  5 pts/1 zsh\n')
    expect(await first).toEqual([{ pid: 5, ppid: 1, pgid: 5, tty: 'pts/1', command: 'zsh' }])
    expect(await second).toBe(await first)
    expect(list).toHaveBeenCalledOnce()
    const later = snapshot()
    answer(undefined)
    expect(await later).toBeUndefined()
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('ein ps, das wirft, gilt als nicht feststellbar', async () => {
    const snapshot = sharedProcessList(() => Promise.reject(new Error('ENOENT')))
    expect(await snapshot()).toBeUndefined()
  })
})

/** node-pty mit PID, sonst ohne Wirkung; `exit` beendet das Terminal. */
function nodePty(pid: number | undefined) {
  const events = new EventEmitter()
  const spawn: NodePtySpawn = () => ({
    ...(pid === undefined ? {} : { pid }),
    write() {},
    resize() {},
    pause() {},
    resume() {},
    kill() {},
    onData: (listener: (data: string) => void) => (events.on('data', listener), { dispose() {} }),
    onExit: (listener: (exit: { exitCode: number }) => void) => (events.on('exit', listener), { dispose() {} })
  })
  return { spawn, exit: () => events.emit('exit', { exitCode: 0 }) }
}

const request = {
  file: '/bin/zsh',
  args: ['-l'],
  cwd: '/projekt',
  env: {},
  cols: 80,
  rows: 24,
  tree: 'session' as const
}
const log = { error: vi.fn(), info: vi.fn() }
const ps = [
  '  100    1  100 ??      /Applications/Minimap.app',
  '  200  100  200 ttys001 -zsh',
  '  201  200  201 ttys001 npm run dev',
  '  300  100  300 ttys002 -zsh'
].join('\n')

describe('PTY unter Unix: die Prozesse unter dem Terminal (terminal/49)', () => {
  it('nennt die Nachkommen der Shell; zwei Shells zugleich kosten ein ps', async () => {
    const list = vi.fn<ListProcesses>(async () => ps)
    const port = unixPty(log, nodePty(200).spawn, noGroups, list)
    const other = unixPty(log, nodePty(300).spawn, noGroups, list)
    const [busy, idle] = [port.spawn(request), other.spawn(request)]
    expect(await busy.processes()).toEqual([{ command: 'npm run dev' }])
    expect(await idle.processes()).toEqual([])

    const shared = unixPty(log, nodePty(200).spawn, noGroups, list)
    list.mockClear()
    const [a, b] = [shared.spawn(request), shared.spawn(request)]
    await Promise.all([a.processes(), b.processes()])
    expect(list).toHaveBeenCalledOnce()
  })

  it('ohne ps oder ohne PID: nicht feststellbar', async () => {
    expect(
      await unixPty(log, nodePty(200).spawn, noGroups, async () => undefined)
        .spawn(request)
        .processes()
    ).toBeUndefined()
    expect(
      await unixPty(log, nodePty(undefined).spawn, noGroups, async () => ps)
        .spawn(request)
        .processes()
    ).toBeUndefined()
  })

  it('nach dem Ende keine Prozesse, ohne ps', async () => {
    const list = vi.fn<ListProcesses>(async () => ps)
    const node = nodePty(200)
    const pty = unixPty(log, node.spawn, noGroups, list).spawn(request)
    node.exit()
    await vi.waitFor(() => expect(pty.processes()).resolves.toEqual([]))
    expect(list).not.toHaveBeenCalled()
  })
})
