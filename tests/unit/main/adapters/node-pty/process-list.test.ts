import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import table from '@fixtures/shell-program/process-lists.json'
import {
  noSystemProcesses,
  parseProcessList,
  psSystemProcesses,
  sharedProcessList,
  TREE_MAX_AGE_MS,
  type ListProcesses
} from '@src/main/adapters/node-pty/process-list'
import { processesBelow, type UnixProcesses } from '@src/main/adapters/node-pty/process-tree'
import { unixPty, type NodePtySpawn } from '@src/main/adapters/node-pty/unix'
import { shellProgram } from '@src/shared/terminal/shell-program'

/** Kein Baum, der beendet würde (terminal/25): Diese Tests fragen nur nach Prozessen. */
const noGroups: UnixProcesses = { self: 1, snapshot: async () => [], snapshotNow: () => [], kill() {} }

describe('Prozesse unter der Shell aus der Prozessliste (fixtures/shell-program, terminal/49)', () => {
  it.each(table.cases)('$system: $note', ({ ps, shellPid, expected, program }) => {
    const below = processesBelow(parseProcessList(ps.join('\n')), shellPid, 'session', 1)
    expect(below.map(({ command }) => command)).toEqual(expected)
    expect(shellProgram(below)).toEqual(program)
  })

  it('überliest unlesbare Zeilen und einen Kreis in der Liste', () => {
    const rows = parseProcessList(
      'kaputt\n  10   1  10 pts/1 0.0 10 zsh\n  11  12  11 pts/1 0.0 10 a\n  12  11  11 pts/1 0.0 10 b\n  13  10  13 pts/1 0.0 10 make\n'
    )
    expect(rows).toHaveLength(4)
    expect(processesBelow(rows, 10, 'descendants', 1).map(({ command }) => command)).toEqual(['make'])
    expect(processesBelow(rows, 11, 'descendants', 1).map(({ command }) => command)).toEqual(['b'])
  })
})

describe('Werte je Prozess aus ps (terminal/74)', () => {
  it('liest CPU in Prozent und den Speicher (rss in KiB) in Bytes', () => {
    expect(parseProcessList('  7  1  7 pts/1  12.5  2048 npm run  dev ')).toEqual([
      { pid: 7, ppid: 1, pgid: 7, tty: 'pts/1', cpu: 12.5, memory: 2048 * 1024, command: 'npm run  dev' }
    ])
  })

  it('nimmt auch ein Komma als Dezimalzeichen (macOS mit deutscher Sprache)', () => {
    expect(parseProcessList('  7  1  7 ttys001 0,3 16 vim')[0]).toMatchObject({ cpu: 0.3, memory: 16 * 1024 })
  })

  it('ein Wert, der nicht passt, fehlt; der Prozess bleibt', () => {
    const [row] = parseProcessList('  7  1  7 pts/1 - 1.5 vim')
    expect(row).toEqual({ pid: 7, ppid: 1, pgid: 7, tty: 'pts/1', command: 'vim' })
  })

  it('ein Zombie ohne Befehlszeile hat einen leeren Befehl', () => {
    expect(parseProcessList('  9  7  7 pts/1 0.0 0')).toEqual([
      { pid: 9, ppid: 7, pgid: 7, tty: 'pts/1', cpu: 0, memory: 0, command: '' }
    ])
  })

  it('processesBelow nennt je Prozess PID, Befehl, CPU und Speicher', () => {
    const rows = parseProcessList(
      '  10  1  10 pts/1 0.0 10 zsh\n  13  10  13 pts/1 4.0 300 make\n  14  13  13 pts/1 - x cc'
    )
    expect(processesBelow(rows, 10, 'session', 1)).toEqual([
      { pid: 13, command: 'make', cpu: 4, memory: 300 * 1024 },
      { pid: 14, command: 'cc' }
    ])
  })
})

describe('Eine Abfrage für alle Terminals (sharedProcessList, terminal/49, terminal/74)', () => {
  it('viele Fragen zugleich teilen sich ein ps', async () => {
    let answer!: (text: string | undefined) => void
    const list = vi.fn<ListProcesses>(() => new Promise((resolve) => (answer = resolve)))
    const snapshot = sharedProcessList(list)
    const first = snapshot()
    const second = snapshot()
    answer('  5  1  5 pts/1 0.0 4 zsh\n')
    expect(await first).toEqual([{ pid: 5, ppid: 1, pgid: 5, tty: 'pts/1', cpu: 0, memory: 4096, command: 'zsh' }])
    expect(await second).toBe(await first)
    expect(list).toHaveBeenCalledOnce()
  })

  it(`für den Systemmonitor (recent) gilt eine Antwort ${TREE_MAX_AGE_MS} ms ab dem Start von ps; wer danach fragt, bekommt ein neues`, async () => {
    let now = 0
    const list = vi.fn<ListProcesses>(async () => '  5  1  5 pts/1 0.0 4 zsh\n')
    const snapshot = sharedProcessList(list, () => now)
    const first = await snapshot('recent')
    now = TREE_MAX_AGE_MS - 1
    expect(await snapshot('recent')).toBe(first)
    expect(list).toHaveBeenCalledOnce()
    now = TREE_MAX_AGE_MS
    expect(await snapshot('recent')).not.toBe(first)
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('eine Frage vor dem Schließen oder Beenden (fresh) nimmt keine fertige Antwort, auch keine junge: neues ps', async () => {
    const list = vi.fn<ListProcesses>(async () => '  5  1  5 pts/1 0.0 4 zsh\n')
    const snapshot = sharedProcessList(list, () => 0)
    const monitor = await snapshot('recent')
    // vim startete eben; die Antwort des Monitors kennt es nicht.
    expect(await snapshot()).not.toBe(monitor)
    expect(await snapshot('fresh')).not.toBe(monitor)
    expect(list).toHaveBeenCalledTimes(3)
  })

  it('eine Frage vor dem Schließen (fresh) teilt sich ein laufendes ps', async () => {
    let answer!: (text: string | undefined) => void
    const list = vi.fn<ListProcesses>(() => new Promise((resolve) => (answer = resolve)))
    const snapshot = sharedProcessList(list, () => 0)
    const monitor = snapshot('recent')
    const question = snapshot('fresh')
    answer('  5  1  5 pts/1 0.0 4 zsh\n')
    expect(await question).toBe(await monitor)
    expect(list).toHaveBeenCalledOnce()
  })

  it('ein gescheitertes ps gilt nicht weiter: die nächste Frage fragt neu', async () => {
    const list = vi.fn<ListProcesses>(async () => undefined)
    const snapshot = sharedProcessList(list, () => 0)
    expect(await snapshot()).toBeUndefined()
    expect(await snapshot()).toBeUndefined()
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
const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
const ps = [
  '  100    1  100 ??      3.0 90000 /Applications/Minimap.app',
  '  200  100  200 ttys001 0.0  2000 -zsh',
  '  201  200  201 ttys001 7.5 40000 npm run dev',
  '  300  100  300 ttys002 0.0  2000 -zsh'
].join('\n')

describe('PTY unter Unix: tree() nennt die Prozesse unter dem Terminal (terminal/49, terminal/74)', () => {
  it('nennt die Nachkommen der Shell; zwei Shells zugleich kosten ein ps', async () => {
    const list = vi.fn<ListProcesses>(async () => ps)
    const port = unixPty(log, nodePty(200).spawn, noGroups, sharedProcessList(list))
    const other = unixPty(log, nodePty(300).spawn, noGroups, sharedProcessList(list))
    const [busy, idle] = [port.spawn(request), other.spawn(request)]
    expect(await busy.tree()).toEqual([{ pid: 201, command: 'npm run dev', cpu: 7.5, memory: 40000 * 1024 }])
    expect(await idle.tree()).toEqual([])

    const shared = unixPty(log, nodePty(200).spawn, noGroups, sharedProcessList(list))
    list.mockClear()
    const [a, b] = [shared.spawn(request), shared.spawn(request)]
    await Promise.all([a.tree(), b.tree()])
    expect(list).toHaveBeenCalledOnce()
  })

  it('ohne ps oder ohne PID: nicht feststellbar', async () => {
    expect(
      await unixPty(
        log,
        nodePty(200).spawn,
        noGroups,
        sharedProcessList(async () => undefined)
      )
        .spawn(request)
        .tree()
    ).toBeUndefined()
    expect(
      await unixPty(
        log,
        nodePty(undefined).spawn,
        noGroups,
        sharedProcessList(async () => ps)
      )
        .spawn(request)
        .tree()
    ).toBeUndefined()
  })

  it('nach dem Ende keine Prozesse, ohne ps', async () => {
    const list = vi.fn<ListProcesses>(async () => ps)
    const node = nodePty(200)
    const pty = unixPty(log, node.spawn, noGroups, sharedProcessList(list)).spawn(request)
    node.exit()
    await vi.waitFor(() => expect(pty.tree()).resolves.toEqual([]))
    expect(list).not.toHaveBeenCalled()
  })
})

describe('Prozesse des Systems für den Systemmonitor (systemmonitor/03)', () => {
  it('Terminals und Systemmonitor teilen ein ps je Takt', async () => {
    const list = vi.fn<ListProcesses>(async () => ps)
    const shared = sharedProcessList(list)
    const pty = unixPty(log, nodePty(200).spawn, noGroups, shared).spawn(request)
    const [tree, all] = await Promise.all([pty.tree('recent'), psSystemProcesses(shared).list()])
    expect(tree).toHaveLength(1)
    expect(all?.map(({ pid, ppid }) => [pid, ppid])).toEqual([
      [100, 1],
      [200, 100],
      [201, 200],
      [300, 100]
    ])
    expect(list).toHaveBeenCalledOnce()
  })

  it('der Systemmonitor nimmt eine junge Antwort, die Frage vor dem Schließen nicht', async () => {
    const list = vi.fn<ListProcesses>(async () => ps)
    const shared = sharedProcessList(list, () => 0)
    const pty = unixPty(log, nodePty(200).spawn, noGroups, shared).spawn(request)
    await psSystemProcesses(shared).list()
    await pty.tree('recent')
    expect(list).toHaveBeenCalledOnce()
    await pty.tree()
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('unter Windows keine Liste: nicht feststellbar', async () => {
    expect(await noSystemProcesses.list()).toBeUndefined()
  })
})
