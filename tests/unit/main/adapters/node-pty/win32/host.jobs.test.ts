/** Job-Objekt je Terminal im Helfer (terminal/25). */
import { describe, expect, it, vi } from 'vitest'
import { DRAIN_LIMIT_MS, descendants, TREE_KILL_AFTER_MS } from '@src/main/adapters/node-pty/win32/host'
import { fakeJobs, setupHost as setup } from './host-fakes'

describe('Job-Objekt je Terminal (terminal/25)', () => {
  it('nimmt den Prozess auf, sobald die PID feststeht: unter der Beta mit der ersten Ausgabe, nur einmal', () => {
    const { jobs, contained } = fakeJobs()
    const { ptys, start } = setup(() => 0, jobs)
    start(1)
    expect(contained).toEqual([])
    ptys[0]!.pid = 4711
    ptys[0]!.output('\x1b[?25l')
    ptys[0]!.output('mehr')
    expect(contained).toEqual([4711])
  })

  it('kommt das Beenden, bevor die PID feststeht, nie mehr danach: Die PID kann schon einem fremden Prozess gehören', () => {
    const { jobs, contained } = fakeJobs()
    const { host, ptys, start } = setup(() => 0, jobs)
    start(1)
    host.handle({ kind: 'kill', id: 1 })
    ptys[0]!.pid = 4711
    ptys[0]!.output('\x1b[?25l')
    host.handle({ kind: 'force', id: 1 })
    expect(contained).toEqual([])
  })

  it('nach einem Fehler an der Leitung nie mehr', () => {
    const { jobs, contained } = fakeJobs()
    const { ptys, start } = setup(() => 0, jobs)
    start(1)
    ptys[0]!.fail(new Error('read ECONNRESET'))
    ptys[0]!.pid = 4711
    ptys[0]!.output('spät')
    expect(contained).toEqual([])
  })

  it('steht die PID schon beim Start fest, gleich dort', () => {
    const { jobs, contained } = fakeJobs()
    const { sent, start } = setup(() => 200, jobs)
    start(1)
    expect(contained).toEqual([200])
    expect(sent).toContainEqual({ kind: 'contained', id: 1, pid: 200 })
  })

  it('nach kill hat Windows vor Ablauf der Sekunde Zeit für das harte Ende des Baums', () => {
    vi.useFakeTimers()
    try {
      const { jobs, events } = fakeJobs()
      const { host, ptys, start } = setup(() => 200, jobs)
      start(1)
      host.handle({ kind: 'kill', id: 1 })
      ptys[0]!.end(0)
      vi.advanceTimersByTime(749)
      expect(events).toEqual([])
      vi.advanceTimersByTime(1)
      expect(events).toEqual(['terminate 200'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('angehalten: kill liest erst weiter (terminal/42), die Frist zählt trotzdem ab dem kill', () => {
    vi.useFakeTimers()
    try {
      const { jobs, events } = fakeJobs()
      const { host, ptys, start } = setup(() => 200, jobs)
      start(1)
      const pty = ptys[0]!
      host.handle({ kind: 'pause', id: 1 })
      host.handle({ kind: 'kill', id: 1 })
      expect(pty.resume).toHaveBeenCalledOnce()
      expect(pty.kill).not.toHaveBeenCalled()
      vi.advanceTimersByTime(DRAIN_LIMIT_MS)
      expect(pty.kill).toHaveBeenCalledOnce()
      expect(events).toEqual([])
      vi.advanceTimersByTime(TREE_KILL_AFTER_MS - DRAIN_LIMIT_MS)
      expect(events).toEqual(['terminate 200'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('force beendet den ganzen Baum sofort und nur einmal, dazu den Prozess', () => {
    vi.useFakeTimers()
    try {
      const { jobs, events } = fakeJobs()
      const { host, start, killProcess } = setup(() => 200, jobs)
      start(1)
      host.handle({ kind: 'kill', id: 1 })
      host.handle({ kind: 'force', id: 1 })
      expect(events).toEqual(['terminate 200'])
      expect(killProcess).toHaveBeenCalledWith(200)
      vi.advanceTimersByTime(TREE_KILL_AFTER_MS)
      expect(events).toEqual(['terminate 200'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('shutdown beendet aktive und noch wartende Jobs sofort, lässt freigegebene Jobs und fremde PIDs in Ruhe', () => {
    vi.useFakeTimers()
    try {
      const { jobs, events } = fakeJobs()
      const { host, ptys, start, killProcess } = setup((index) => 200 + index, jobs)
      start(1)
      start(2)
      start(3)
      ptys[0]!.end(0)
      host.handle({ kind: 'kill', id: 2 })
      ptys[1]!.end(1)
      host.handle({ kind: 'shutdown' })
      expect(events).toEqual(['release 200', 'terminate 201', 'terminate 202'])
      host.handle({ kind: 'shutdown' })
      vi.advanceTimersByTime(TREE_KILL_AFTER_MS)
      expect(events).toHaveLength(3)
      expect(killProcess).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('endet der Prozess von selbst, gibt der Helfer den Job frei: Was er gestartet hat, bleibt', () => {
    vi.useFakeTimers()
    try {
      const { jobs, events } = fakeJobs()
      const { ptys, start } = setup(() => 200, jobs)
      start(1)
      ptys[0]!.end(0)
      vi.advanceTimersByTime(TREE_KILL_AFTER_MS)
      expect(events).toEqual(['release 200'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('scheitert die Aufnahme, läuft das Terminal wie vorher, und das Ende nennt es', () => {
    const { jobs } = fakeJobs(true)
    const { host, sent, ptys, start, killProcess } = setup(() => 200, jobs)
    start(1)
    host.handle({ kind: 'force', id: 1 })
    expect(killProcess).toHaveBeenCalledWith(200)
    ptys[0]!.end(1)
    expect(sent.at(-1)).toMatchObject({ kind: 'exit', id: 1, killed: true, swallowed: { job: 1 } })
  })
})

describe('Prozesse unter dem Terminal aus dem Job-Objekt (terminal/25, für Ticket 49)', () => {
  it('die flachsten zuerst, ohne den Prozess des Terminals; PID und nur der Dateiname, ohne CPU und Speicher (bis terminal/75); verwaiste danach', () => {
    const found = [
      { pid: 30, ppid: 20, name: 'C:\\x\\esbuild.exe' },
      { pid: 200, ppid: 1, name: 'C:\\Windows\\System32\\cmd.exe' },
      { pid: 40, ppid: 999, name: 'verwaist.exe' },
      { pid: 20, ppid: 200, name: 'C:\\Programme\\nodejs\\node.exe' },
      { pid: 21, ppid: 200, name: 'git.exe' }
    ]
    expect(descendants(200, found)).toEqual([
      { pid: 20, command: 'node.exe' },
      { pid: 21, command: 'git.exe' },
      { pid: 30, command: 'esbuild.exe' },
      { pid: 40, command: 'verwaist.exe' }
    ])
  })

  it('antwortet mit der Nummer der Frage; ohne Job, ohne Terminal oder bei Fehler ohne Liste', () => {
    const listed = [
      { pid: 200, ppid: 1, name: 'cmd.exe' },
      { pid: 20, ppid: 200, name: 'node.exe' }
    ]
    const withJob = setup(() => 200, fakeJobs(false, listed).jobs)
    withJob.start(1)
    withJob.host.handle({ kind: 'processes', id: 1, request: 5 })
    expect(withJob.sent.at(-1)).toEqual({
      kind: 'processes',
      request: 5,
      processes: [{ pid: 20, command: 'node.exe' }]
    })
    withJob.host.handle({ kind: 'processes', id: 9, request: 6 })
    expect(withJob.sent.at(-1)).toEqual({ kind: 'processes', request: 6 })

    // Das Addon findet den Job nicht mehr oder die Abfrage scheitert.
    const failing = setup(() => 200, {
      contain: () => ({ job: { processes: () => undefined, terminate() {}, release() {} } })
    })
    failing.start(1)
    failing.host.handle({ kind: 'processes', id: 1, request: 7 })
    expect(failing.sent.at(-1)).toEqual({ kind: 'processes', request: 7 })

    const without = setup(() => 200)
    without.start(1)
    without.host.handle({ kind: 'processes', id: 1, request: 8 })
    expect(without.sent.at(-1)).toEqual({ kind: 'processes', request: 8 })
  })
})

it('bei einer direkten Session bleibt der Job bis zur ausdrücklichen Bestätigung bestehen', () => {
  vi.useFakeTimers()
  try {
    const { jobs, events } = fakeJobs()
    const { host, start, ptys } = setup(() => 200, jobs)
    start(1)
    host.handle({ kind: 'kill', id: 1, manual: true })
    expect(ptys[0]!.write).toHaveBeenCalledWith('\x03')
    expect(ptys[0]!.kill).not.toHaveBeenCalled()
    vi.advanceTimersByTime(10000)
    expect(events).toEqual([])
    host.handle({ kind: 'force', id: 1 })
    expect(events).toEqual(['signal 200'])
  } finally {
    vi.useRealTimers()
  }
})

it('behält nach Strg+C einen laufenden Job auch nach dem Ende der Wurzel bis zur Entscheidung', () => {
  vi.useFakeTimers()
  try {
    const children = [{ pid: 201, name: 'kind' }]
    const { jobs, events } = fakeJobs(false, children)
    const { host, start, ptys, sent, killProcess } = setup(() => 200, jobs)
    start(1)
    host.handle({ kind: 'kill', id: 1, manual: true })
    ptys[0]!.end(0)
    vi.advanceTimersByTime(6000)
    expect(events).toEqual([])
    expect(sent.some((item) => item.kind === 'exit')).toBe(false)
    host.handle({ kind: 'force', id: 1 })
    expect(events).toEqual(['signal 200'])
    expect(killProcess).not.toHaveBeenCalled()
    vi.advanceTimersByTime(3000)
    expect(sent.some((item) => item.kind === 'exit')).toBe(false)
    children.length = 0
    vi.advanceTimersByTime(300)
    expect(events).toEqual(['signal 200', 'release 200'])
    expect(sent.at(-1)).toMatchObject({ kind: 'exit', id: 1 })
  } finally {
    vi.useRealTimers()
  }
})

it('erreicht nach dem Kernwechsel nur dieselbe PTY und das zugehörige Job-Objekt', () => {
  const { jobs, events } = fakeJobs()
  const dispose = vi.fn()
  const install = vi.fn((_pid: number, _signal: (force: boolean) => void) => ({
    stamp: 'beleg',
    dispose,
    markStopped: vi.fn()
  }))
  const { start, ptys, sent, killProcess } = setup((index) => 42 + index, jobs, install)
  start(1)
  start(2)
  expect(sent).toContainEqual({ kind: 'contained', id: 1, pid: 42, stamp: 'beleg' })
  const signal = install.mock.calls[0]![1]
  signal(false)
  expect(ptys[0]!.write).toHaveBeenCalledWith('\x03')
  expect(ptys[1]!.write).not.toHaveBeenCalled()
  expect(events).toHaveLength(0)
  signal(true)
  expect(events).toEqual(['signal 42'])
  expect(killProcess).not.toHaveBeenCalled()
  ptys[0]!.end(1)
  expect(dispose).toHaveBeenCalledTimes(1)
})

it('meldet schon die manuelle Stopp-Anfrage des ursprünglichen Kerns an das nächste Register', () => {
  const { jobs } = fakeJobs()
  const markStopped = vi.fn()
  const { host, start, ptys } = setup(
    () => 42,
    jobs,
    () => ({ stamp: 'beleg', markStopped, dispose: vi.fn() })
  )
  start(1)
  host.handle({ kind: 'kill', id: 1, manual: true })
  expect(markStopped).toHaveBeenCalledOnce()
  expect(ptys[0]!.write).toHaveBeenCalledExactlyOnceWith('\x03')
})

it.each(['fehlt', 'abgelehnt'])('erreicht die PTY auch wenn das Job-Objekt %s, ohne eine PID zu beenden', (reason) => {
  const dispose = vi.fn()
  const listen = vi.fn((_pid: number, _signal: (force: boolean) => void) => ({
    stamp: 'beleg',
    markStopped: vi.fn(),
    dispose
  }))
  const jobs = reason === 'fehlt' ? undefined : { contain: () => ({ error: 5 }) }
  const { start, ptys, sent, killProcess } = setup(() => 0, jobs, listen)
  start(1)
  const pty = ptys[0]!
  pty.pid = 42
  pty.output('bereit')
  expect(sent).toContainEqual({ kind: 'identified', id: 1, pid: 42, stamp: 'beleg' })
  expect(sent.some((msg) => msg.kind === 'contained')).toBe(false)
  const signal = listen.mock.calls[0]![1]
  signal(false)
  expect(pty.write).toHaveBeenCalledWith('\x03')
  expect(pty.kill).not.toHaveBeenCalled()
  signal(true)
  expect(pty.kill).toHaveBeenCalledOnce()
  pty.end(1)
  signal(true)
  expect(pty.kill).toHaveBeenCalledOnce()
  expect(dispose).toHaveBeenCalledOnce()
  expect(killProcess).not.toHaveBeenCalled()
})

it('eskaliert nach lokalem Strg+C ohne Job nur über die ursprüngliche PTY', () => {
  const { host, ptys, start, killProcess } = setup(() => 42)
  start(1)
  host.handle({ kind: 'kill', id: 1, manual: true })
  expect(ptys[0]!.write).toHaveBeenCalledWith('\x03')
  expect(ptys[0]!.kill).not.toHaveBeenCalled()
  host.handle({ kind: 'force', id: 1 })
  expect(ptys[0]!.kill).toHaveBeenCalledOnce()
  expect(killProcess).not.toHaveBeenCalled()
})
