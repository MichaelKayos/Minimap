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
