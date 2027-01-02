import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PtyHandle, PtyPort } from '@src/main/ports/pty'
import { type Helper, exited, log, request, requests, settle, watch } from './pty.testutil'

const forks = vi.hoisted(() => [] as unknown[])
const forkOptions = vi.hoisted(() => [] as unknown[])
const forkArgs = vi.hoisted(() => [] as string[][])
/** Lässt den nächsten Start des Helfers scheitern. */
const forkFails = vi.hoisted(() => ({ next: false }))
vi.mock('electron', async () =>
  (await import('./pty.testutil')).forkingElectron({ forks, forkOptions, forkArgs, forkFails })
)
vi.mock('@src/main/adapters/node-pty/win32/process?modulePath', () => ({ default: 'helper.js' }))
vi.mock('@src/shared/util/timing', () => ({
  timeOperation: (_name: string, run: () => unknown) => run()
}))

let port: PtyPort
beforeEach(async () => {
  forks.length = 0
  log.error.mockClear()
  log.info.mockClear()
  vi.resetModules()
  const { windowsPty } = await import('@src/main/adapters/node-pty/win32/pty')
  port = windowsPty(log, '/app/job_object.node')
})

const spawn = (): PtyHandle => port.spawn(request)
const helper = (index = 0): Helper => forks[index] as Helper
/** Die Nummer des zuletzt gestarteten Terminals. */
const lastId = (of = helper()) => requests(of, 'start').at(-1)!.id

describe('Ein Helfer für alle Terminals', () => {
  it('bewahrt ein bestätigtes Signal und die Schreibfreigabe nach dem Prozessende', () => {
    const observed = vi.fn()
    spawn().onExit(observed)
    helper().emit('message', { ...exited(0), signal: 15, id: lastId() })
    expect(observed).toHaveBeenCalledExactlyOnceWith(
      { kind: 'exited', code: 0, signal: 15, beforeOutput: false, killed: false },
      'root-exited'
    )
  })
  it.each([
    { ...exited(0), exitCode: undefined },
    { ...exited(0), exitCode: NaN },
    { ...exited(0), signal: Infinity }
  ])('liefert bei %o keine Schreibfreigabe', (message) => {
    const observed = vi.fn()
    spawn().onExit(observed)
    helper().emit('message', { ...message, id: lastId() })
    helper().emit('message', { ...exited(0), id: lastId() })
    expect(observed).toHaveBeenCalledExactlyOnceWith({ kind: 'host-lost' }, undefined)
  })
  it('liest nur stderr des Helfers; stdout geht nirgends hin und kann nicht volllaufen (Nachlauf 02)', () => {
    forkOptions.length = 0
    port.warmUp()
    expect(forkOptions[0]).toMatchObject({ stdio: ['ignore', 'ignore', 'pipe'] })
  })

  it('steht schon vor dem ersten Terminal bereit und bleibt einer', () => {
    port.warmUp()
    expect(forks).toHaveLength(1)
    spawn()
    spawn()
    expect(forks).toHaveLength(1)
    const ids = requests(helper(), 'start').map(({ id }) => id)
    expect(new Set(ids).size).toBe(2)
    expect(port.waitsForExitsOnQuit).toBe(true)
  })

  it('startet im Helfer mit Befehl, Ordner, Umgebung und Größe', () => {
    spawn()
    expect(requests(helper(), 'start')[0]).toEqual({
      kind: 'start',
      id: 1,
      file: 'C:\\claude.exe',
      args: ['attach', 'abc'],
      options: { name: 'xterm-256color', cols: 80, rows: 24, cwd: 'C:\\projekt', env: { TERM: 'xterm-256color' } }
    })
  })

  it('verteilt Ausgabe und Ende nach der Nummer', () => {
    const first = watch(spawn())
    const second = watch(spawn())
    const [a, b] = requests(helper(), 'start').map(({ id }) => id)
    helper().emit('message', { kind: 'data', id: b, data: 'zwei' })
    helper().emit('message', { kind: 'data', id: a, data: 'eins' })
    helper().emit('message', { id: a, ...exited(0) })
    expect(first).toEqual({
      output: ['eins'],
      exits: [{ kind: 'exited', code: 0, beforeOutput: false, killed: false }]
    })
    expect(second).toEqual({ output: ['zwei'], exits: [] })
    expect(helper().kill).not.toHaveBeenCalled()
  })

  it('bestätigt bei vorzeitig geschlossener Leitung ohne Exit-Code kein Prozessende (terminal/72)', () => {
    const lost = vi.fn()
    spawn().onExit(lost)
    const id = lastId()
    helper().emit('message', { kind: 'started', id })
    helper().emit('message', { kind: 'data', id, data: 'exit 3' })
    helper().emit('message', { kind: 'exit', id, beforeOutput: false, killed: false })
    expect(lost.mock.calls).toEqual([[{ kind: 'host-lost' }, undefined]])

    const reopened = vi.fn()
    spawn().onExit(reopened)
    helper().emit('message', { id: lastId(), ...exited(3) })
    expect(reopened.mock.calls).toEqual([
      [{ kind: 'exited', code: 3, beforeOutput: false, killed: false }, 'root-exited']
    ])
    expect(helper().kill).not.toHaveBeenCalled()
  })

  it('hangup und terminate sind dasselbe erste kill, force das zweite; nie ein drittes (node-pty #983)', async () => {
    const pty = spawn()
    helper().emit('message', { kind: 'started', id: lastId() })
    pty.kill('hangup')
    pty.kill('terminate')
    pty.kill('terminate')
    expect(requests(helper(), 'kill')).toHaveLength(1)
    pty.kill('force')
    pty.kill('force')
    await settle()
    expect(requests(helper(), 'kill')).toHaveLength(1)
    expect(requests(helper(), 'force')).toHaveLength(1)
    expect(helper().kill).not.toHaveBeenCalled()
  })

  it('force wartet auf started und schließt zuerst die Pseudokonsole', async () => {
    const pty = spawn()
    pty.kill('force')
    await settle()
    expect(requests(helper(), 'force')).toHaveLength(0)
    helper().emit('message', { kind: 'started', id: lastId() })
    await settle()
    expect(helper().postMessage.mock.calls.map(([message]) => (message as { kind: string }).kind)).toEqual([
      'start',
      'kill',
      'force'
    ])
  })

  it('endet der Helfer, enden alle Terminals mit host-lost, und ein neues Anhängen geht danach', () => {
    vi.useFakeTimers()
    const first = watch(spawn())
    const second = watch(spawn())
    const [a] = requests(helper(), 'start').map(({ id }) => id)
    helper().emit('message', { kind: 'started', id: a })
    vi.advanceTimersByTime(5_000)
    helper().emit('exit', 1)
    vi.useRealTimers()
    for (const terminal of [first, second]) {
      expect(terminal.output).toEqual([])
      expect(terminal.exits).toEqual([{ kind: 'host-lost' }])
    }
    // Der Helfer startet neu und nimmt das nächste Terminal.
    expect(forks).toHaveLength(2)
    const third = watch(spawn())
    helper(1).emit('message', { kind: 'data', id: lastId(helper(1)), data: 'wieder da' })
    expect(third.output).toEqual(['wieder da'])
  })

  it('stürzt er gleich nach dem Start ab, startet er erst mit dem nächsten Terminal neu', () => {
    const first = watch(spawn())
    helper().emit('exit', 1)
    expect(first.exits).toEqual([{ kind: 'host-lost' }])
    expect(forks).toHaveLength(1)
    spawn()
    expect(forks).toHaveLength(2)
  })

  it('nach Helferverlust bestätigt nur eine belegte, beendete Job-PID das Ende des Schreibers', () => {
    const exitedPid = 12001
    const livePid = 12002
    const probe = vi.spyOn(process, 'kill').mockImplementation((pid) => {
      if (pid === exitedPid) throw Object.assign(new Error('gone'), { code: 'ESRCH' })
      return true
    })
    try {
      const observed = [vi.fn(), vi.fn(), vi.fn()]
      for (const [index, listener] of observed.entries()) {
        spawn().onExit(listener)
        const pid = [exitedPid, livePid][index]
        if (pid) helper().emit('message', { kind: 'contained', id: lastId(), pid })
      }
      helper().emit('exit', 1)
      expect(observed[0]).toHaveBeenCalledExactlyOnceWith({ kind: 'host-lost' }, 'root-exited')
      expect(observed[1]).not.toHaveBeenCalled()
      port.shutdown()
      expect(observed[1]).toHaveBeenCalledExactlyOnceWith({ kind: 'host-lost' }, undefined)
      expect(observed[2]).toHaveBeenCalledExactlyOnceWith({ kind: 'host-lost' }, undefined)
      expect(probe.mock.calls).toEqual([
        [exitedPid, 0],
        [livePid, 0]
      ])
    } finally {
      probe.mockRestore()
    }
  })

  it('lässt nach Helferverlust drei Attach-Prozesse einzeln erst nach dem jeweils passenden Ende wieder zu', () => {
    vi.useFakeTimers()
    const gone = new Set([12001])
    const probe = vi.spyOn(process, 'kill').mockImplementation((pid, signal) => {
      if (signal !== 0) throw Error('Kein Signal senden')
      if (gone.has(pid)) throw Object.assign(new Error('beendet'), { code: 'ESRCH' })
      if (pid === 12003) throw Object.assign(new Error('unklar'), { code: 'EPERM' })
      return true
    })
    const attempts: number[] = []
    try {
      for (const pid of [12001, 12002, 12003]) {
        spawn().onExit((exit, proof) => {
          if (exit.kind === 'host-lost' && proof === 'root-exited') {
            attempts.push(pid)
            spawn()
          }
        })
        helper().emit('message', { kind: 'contained', id: lastId(), pid })
        helper().emit('message', { kind: 'started', id: lastId() })
      }
      vi.advanceTimersByTime(1100)
      helper().emit('exit', 1)
      expect(attempts).toEqual([12001])
      // Doppelte und fremde Nachrichten dürfen keine andere Instanz freigeben.
      helper().emit('message', { ...exited(0), id: 2 })
      helper(1).emit('message', { ...exited(0), id: 3 })
      helper().emit('exit', 1)
      vi.advanceTimersByTime(3000)
      expect(attempts).toEqual([12001])
      gone.add(12003)
      vi.advanceTimersByTime(2000)
      expect(attempts).toEqual([12001, 12003])
      gone.add(12002)
      vi.advanceTimersByTime(2000)
      expect(attempts).toEqual([12001, 12003, 12002])
      vi.advanceTimersByTime(6000)
      expect(requests(helper(1), 'start')).toHaveLength(3)
      expect(probe.mock.calls.every(([, signal]) => signal === 0)).toBe(true)
    } finally {
      port.shutdown()
      probe.mockRestore()
      vi.useRealTimers()
    }
  })

  it('beendet beim Abbau auch einen noch ungeklärten Job genau einmal ohne Schreibfreigabe', () => {
    vi.useFakeTimers()
    const probe = vi.spyOn(process, 'kill').mockReturnValue(true)
    try {
      const observed = vi.fn()
      const old = spawn()
      old.onExit(observed)
      const id = lastId()
      helper().emit('message', { kind: 'contained', id, pid: 12001 })
      helper().emit('exit', 1)
      const count = helper().postMessage.mock.calls.length
      old.write('Darf nicht mehr ankommen')
      expect(helper().postMessage).toHaveBeenCalledTimes(count)
      vi.advanceTimersByTime(31000)
      expect(observed).not.toHaveBeenCalled()
      port.beginQuit()
      port.shutdown()
      const attempts = probe.mock.calls.length
      vi.advanceTimersByTime(5000)
      helper().emit('message', { ...exited(0), id })
      expect(probe).toHaveBeenCalledTimes(attempts)
      expect(observed).toHaveBeenCalledExactlyOnceWith({ kind: 'host-lost' }, undefined)
    } finally {
      probe.mockRestore()
      vi.useRealTimers()
    }
  })

  it('startet den Helfer neu, wenn drei Terminals in Folge nicht aufgehen (Nachlauf 02)', () => {
    port.warmUp()
    const open = () => {
      spawn()
      return lastId()
    }
    // Ein gelungener Start dazwischen setzt die Zählung zurück.
    helper().emit('message', { kind: 'open-failed', id: open(), error: 'EINVAL' })
    helper().emit('message', { kind: 'open-failed', id: open(), error: 'EINVAL' })
    helper().emit('message', { kind: 'started', id: open() })
    helper().emit('message', { kind: 'open-failed', id: open(), error: 'EINVAL' })
    helper().emit('message', { kind: 'open-failed', id: open(), error: 'EINVAL' })
    expect(helper().kill).not.toHaveBeenCalled()
    helper().emit('message', { kind: 'open-failed', id: open(), error: 'EINVAL' })
    expect(helper().kill).toHaveBeenCalledOnce()
    expect(log.error).toHaveBeenCalledWith('ConPTY-Helfer wird neu gestartet', expect.stringContaining('3'))
  })

  it('beim Beenden der App startet der Helfer nicht neu', () => {
    port.warmUp()
    port.shutdown()
    expect(helper().kill).toHaveBeenCalledOnce()
    helper().emit('exit', 0)
    expect(forks).toHaveLength(1)
  })
})

describe('Höchstens fünf Neustarts in fünf Minuten (terminal/39)', () => {
  const blocked = { kind: 'host-lost', restartBlocked: true }
  beforeEach(() => {
    vi.useFakeTimers()
    port.warmUp()
  })
  afterEach(() => {
    port.shutdown()
    vi.useRealTimers()
  })

  function crash(age = 1_000): void {
    vi.advanceTimersByTime(age)
    helper(forks.length - 1).emit('exit', 1)
  }

  function restartFive(): void {
    const before = forks.length
    for (let i = 0; i < 5; i++) crash()
    expect(forks).toHaveLength(before + 5)
  }

  it('bleibt auch für spätere Terminals aus und belegt nur für sie den ausgebliebenen Start', async () => {
    restartFive()
    const lost = vi.fn()
    spawn().onExit(lost)
    const other = watch(spawn())
    crash()
    expect(forks).toHaveLength(6)
    expect(lost).toHaveBeenCalledExactlyOnceWith(blocked, undefined)
    expect(other.exits).toEqual([blocked])
    vi.advanceTimersByTime(300_000)
    port.warmUp()
    const refused = spawn()
    const end = vi.fn()
    refused.onExit(end)
    await expect(refused.started).resolves.toBe(false)
    expect(end).toHaveBeenCalledExactlyOnceWith(blocked, 'never-started')
    expect(forks).toHaveLength(6)
  })

  it('zählt nach „Neu verbinden“ sofort von vorn, auch bei Doppelklick', () => {
    restartFive()
    crash()
    port.reconnect?.()
    port.reconnect?.()
    expect(forks).toHaveLength(7)
    restartFive()
    crash()
    expect(forks).toHaveLength(12)
    port.shutdown()
    port.reconnect?.()
    expect(forks).toHaveLength(12)
  })

  it('zählt nach genau fünf Minuten ohne Absturz neu', () => {
    restartFive()
    crash(300_000)
    expect(forks).toHaveLength(7)
    for (let i = 0; i < 5; i++) crash()
    expect(forks).toHaveLength(11)
  })

  it('im gleitenden Zeitfenster wird nur der älteste Versuch frei', () => {
    restartFive()
    crash(296_000)
    expect(forks).toHaveLength(7)
    crash(1)
    port.warmUp()
    expect(forks).toHaveLength(7)
  })

  it('nach Beginn des Beendens startet der Helfer nicht mehr', () => {
    port.beginQuit()
    crash()
    port.warmUp()
    expect(forks).toHaveLength(1)
  })

  it('zählt verschobene Neustarts mit, auch wenn ein neuer Terminalstart sie auslöst', () => {
    for (let i = 0; i < 6; i++) {
      crash(1)
      spawn()
    }
    expect(forks).toHaveLength(6)
  })

  it('zählt Fehlversuche, fängt einen gescheiterten Neustart ab und ignoriert alte Exits', () => {
    forkFails.next = true
    expect(() => crash()).not.toThrow()
    spawn()
    helper().emit('exit', 1)
    for (let i = 0; i < 4; i++) crash()
    expect(forks).toHaveLength(5)
  })
})

describe('Zusagen des PTY-Ports unter Windows', () => {
  it('spawn wirft nie: scheitert der Start des Helfers, ist started false und das Ende open-failed', async () => {
    forkFails.next = true
    let pty: PtyHandle | undefined
    expect(() => (pty = spawn())).not.toThrow()
    const terminal = watch(pty!)
    await expect(pty!.started).resolves.toBe(false)
    await settle()
    expect(terminal.exits).toEqual([{ kind: 'open-failed', error: 'Error: fork kaputt' }])
  })

  it('spawn wirft nie: scheitert das Senden an den Helfer, ist started false und das Ende open-failed', async () => {
    port.warmUp()
    helper().postMessage.mockImplementationOnce(() => {
      throw new Error('Kanal zu')
    })
    const pty = spawn()
    const terminal = watch(pty)
    await expect(pty.started).resolves.toBe(false)
    await settle()
    expect(terminal.exits).toEqual([{ kind: 'open-failed', error: 'Error: Kanal zu' }])
    expect(log.error).toHaveBeenCalledWith('Terminal öffnen', expect.any(Error))
  })

  it.each([undefined, 'never-started'])('gibt einen belegten Startfehler weiter (%s)', async (processEnd) => {
    const pty = spawn()
    const id = lastId()
    const listener = vi.fn()
    pty.onExit(listener)
    helper().emit('message', { kind: 'open-failed', id, error: 'EINVAL', processEnd })
    helper().emit('message', { id, ...exited(1) })
    await expect(pty.started).resolves.toBe(false)
    expect(listener).toHaveBeenCalledExactlyOnceWith({ kind: 'open-failed', error: 'EINVAL' }, processEnd)
  })

  it('wer sich nach dem Ende anmeldet, bekommt es nachgeliefert', async () => {
    const pty = spawn()
    helper().emit('message', { id: lastId(), ...exited(2) })
    const terminal = watch(pty)
    expect(terminal.exits).toEqual([])
    await settle()
    expect(terminal.exits).toEqual([{ kind: 'exited', code: 2, beforeOutput: false, killed: false }])
  })

  it('erst bei shutdown fordert der Port das Ende der Jobs an, auch bei geschlossener Leitung endet der Helfer', () => {
    const terminal = watch(spawn())
    port.beginQuit()
    expect(requests(helper(), 'shutdown')).toHaveLength(0)
    helper().postMessage.mockImplementation(() => {
      throw new Error('schon geschlossen')
    })
    port.shutdown()
    expect(requests(helper(), 'shutdown')).toHaveLength(1)
    expect(helper().kill).toHaveBeenCalledOnce()
    expect(terminal.exits).toEqual([{ kind: 'host-lost' }])
  })

  it('shutdown: jedes lebende Terminal endet genau einmal mit host-lost, noch während des Aufrufs', () => {
    const ended = watch(spawn())
    helper().emit('message', { id: lastId(), ...exited(0) })
    const living = watch(spawn())
    port.shutdown()
    expect(ended.exits).toEqual([{ kind: 'exited', code: 0, beforeOutput: false, killed: false }])
    expect(living.exits).toEqual([{ kind: 'host-lost' }])
    // Das Ende des Helfers danach meldet nichts ein zweites Mal.
    helper().emit('exit', 0)
    expect(living.exits).toHaveLength(1)
  })
})

it.each(['contained', 'identified'])(
  'liefert die zunächst fehlende Prozessnummer genau einmal nach (%s)',
  async (kind) => {
    const handle = spawn()
    const id = lastId()
    helper().emit('message', { kind: 'started', id })
    expect(await handle.started).toBe(true)
    expect(handle.pid?.()).toBeUndefined()
    const report = vi.fn()
    handle.onPid?.(report)
    const reportPid = (pid: number) => helper().emit('message', { kind, pid, id, stamp: 'beleg' })
    reportPid(-1)
    reportPid(42)
    reportPid(43)
    expect(handle.pid?.()).toBe(42)
    helper().emit('message', { ...exited(0), id })
    reportPid(44)
    expect(report.mock.calls).toEqual([[42]])
  }
)
