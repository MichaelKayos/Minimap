import { describe, expect, it, vi } from 'vitest'
import { DA1_ANSWER } from '@src/main/adapters/node-pty/win32/da1'
import {
  DRAIN_LIMIT_MS,
  fatalExit,
  descendants,
  ptyHost,
  TREE_KILL_AFTER_MS,
  type FakeablePty,
  type PtyMessage
} from '@src/main/adapters/node-pty/win32/host'
import type { JobProcess, ProcessJobs } from '@src/main/adapters/node-pty/win32/job-object'

/** Eine PTY zum Zusehen: Ausgabe und Ende löst der Test aus. */
function fakePty(pid: number) {
  const data: ((data: string) => void)[] = []
  const exit: ((exit: { exitCode: number; signal?: number }) => void)[] = []
  const errors: ((error: Error) => void)[] = []
  const pty = {
    pid,
    write: vi.fn(),
    resize: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    kill: vi.fn(),
    onData: (listener: (data: string) => void) => {
      data.push(listener)
    },
    onExit: (listener: (exit: { exitCode: number; signal?: number }) => void) => {
      exit.push(listener)
    },
    onError: (listener: (error: Error) => void) => {
      errors.push(listener)
    },
    /** Wie node-pty: Ohne zweiten Zuhörer würfe der Fehler und beendete den Helfer. */
    fail: (error: Error) => {
      if (errors.length === 0) throw error
      errors.forEach((listener) => listener(error))
    },
    output: (text: string) => data.forEach((listener) => listener(text)),
    end: (exitCode: number) => exit.forEach((listener) => listener({ exitCode }))
  }
  return pty satisfies FakeablePty & object
}

/** Job-Objekte zum Zusehen: welche PIDs hineinkamen und was mit jedem Job geschah (terminal/25). */
function fakeJobs(fails = false, listed: readonly JobProcess[] = []) {
  const contained: number[] = []
  const events: string[] = []
  const jobs: ProcessJobs = {
    contain(pid) {
      contained.push(pid)
      if (fails) return { error: 5 }
      return {
        job: {
          processes: () => listed,
          terminate: () => void events.push(`terminate ${pid}`),
          release: () => void events.push(`release ${pid}`)
        }
      }
    }
  }
  return { jobs, contained, events }
}

function setup(pid = (index: number) => 100 + index, jobs?: ProcessJobs) {
  const sent: PtyMessage[] = []
  const ptys: ReturnType<typeof fakePty>[] = []
  const killProcess = vi.fn()
  const host = ptyHost({
    ...(jobs && { jobs }),
    send: (message) => sent.push(message),
    spawn: () => {
      const pty = fakePty(pid(ptys.length))
      ptys.push(pty)
      return pty
    },
    conpty: () => ({ present: true, path: 'conpty.dll' }),
    killProcess,
    batchMs: 5
  })
  const start = (id: number) => host.handle({ kind: 'start', id, file: 'claude', args: ['attach'], options: {} })
  return { host, sent, ptys, start, killProcess }
}

describe('Ein Helfer für viele Terminals', () => {
  it('ein Fehler an der Leitung eines Terminals beendet nur dieses, nicht den Helfer; killed bleibt false', () => {
    const { sent, ptys, start } = setup()
    start(1)
    start(2)
    expect(() => ptys[0]!.fail(Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }))).not.toThrow()
    expect(ptys[0]!.kill).toHaveBeenCalledTimes(1)
    expect(ptys[1]!.kill).not.toHaveBeenCalled()
    ptys[0]!.end(1)
    // Das Ende hat nicht die App verlangt (Zusage `killed` am Port).
    expect(sent.at(-1)).toEqual({
      kind: 'exit',
      id: 1,
      exitCode: 1,
      beforeOutput: true,
      killed: false,
      swallowed: { socket: 1 }
    })
    ptys[1]!.output('weiter da')
    expect(sent.at(-1)).toEqual({ kind: 'data', id: 2, data: 'weiter da' })
  })

  it('zwei Terminals vertauschen keine Ausgabe', () => {
    const { sent, ptys, start } = setup()
    start(1)
    start(2)
    ptys[1]!.output('zwei')
    ptys[0]!.output('eins')
    expect(sent.filter(({ kind }) => kind === 'data')).toEqual([
      { kind: 'data', id: 2, data: 'zwei' },
      { kind: 'data', id: 1, data: 'eins' }
    ])
    expect(sent.filter(({ kind }) => kind === 'started')).toEqual([
      { kind: 'started', id: 1 },
      { kind: 'started', id: 2 }
    ])
  })

  it('Eingabe, Größe und Beenden gehen an die PTY mit der Nummer', () => {
    const { host, ptys, start } = setup()
    start(1)
    start(2)
    host.handle({ kind: 'write', id: 2, data: 'x' })
    host.handle({ kind: 'resize', id: 1, cols: 80, rows: 24 })
    host.handle({ kind: 'kill', id: 2 })
    expect(ptys[1]!.write).toHaveBeenCalledWith('x')
    expect(ptys[0]!.write).not.toHaveBeenCalled()
    expect(ptys[0]!.resize).toHaveBeenCalledWith(80, 24)
    expect(ptys[1]!.kill).toHaveBeenCalledOnce()
    expect(ptys[0]!.kill).not.toHaveBeenCalled()
  })

  it('Anhalten und Weiterlesen gehen an die PTY mit der Nummer (Flusskontrolle, terminal/42)', () => {
    const { host, ptys, start } = setup()
    start(1)
    start(2)
    host.handle({ kind: 'pause', id: 2 })
    host.handle({ kind: 'resume', id: 2 })
    expect(ptys[1]!.pause).toHaveBeenCalledOnce()
    expect(ptys[1]!.resume).toHaveBeenCalledOnce()
    expect(ptys[0]!.pause).not.toHaveBeenCalled()
  })

  it('das Ende des einen lässt das andere laufen', () => {
    const { host, sent, ptys, start } = setup()
    start(1)
    start(2)
    ptys[0]!.end(0)
    expect(sent).toContainEqual({ kind: 'exit', id: 1, exitCode: 0, beforeOutput: true, killed: false })
    // Nachrichten an das beendete Terminal gehen ins Leere.
    host.handle({ kind: 'write', id: 1, data: 'weg' })
    expect(ptys[0]!.write).not.toHaveBeenCalled()
    host.handle({ kind: 'write', id: 2, data: 'da' })
    ptys[1]!.output('weiter')
    expect(ptys[1]!.write).toHaveBeenCalledWith('da')
    expect(sent.at(-1)).toEqual({ kind: 'data', id: 2, data: 'weiter' })
  })

  it('ruft kill der PTY höchstens einmal, danach beendet es nur den Prozess', () => {
    const { host, ptys, start, killProcess } = setup()
    start(1)
    host.handle({ kind: 'kill', id: 1 })
    host.handle({ kind: 'kill', id: 1 })
    host.handle({ kind: 'force', id: 1 })
    expect(ptys[0]!.kill).toHaveBeenCalledOnce()
    expect(killProcess).toHaveBeenCalledWith(100)
  })

  it('scheitert der Start, endet nur dieses Terminal mit Meldung', () => {
    const sent: PtyMessage[] = []
    const host = ptyHost({
      send: (message) => sent.push(message),
      spawn: () => {
        throw new Error('kaputt')
      },
      conpty: () => ({ present: true, path: 'conpty.dll' }),
      killProcess: vi.fn(),
      batchMs: 5
    })
    host.handle({ kind: 'start', id: 7, file: 'claude', args: [], options: {} })
    expect(sent).toEqual([
      { kind: 'open-failed', id: 7, error: 'Error: kaputt' },
      { kind: 'exit', id: 7, exitCode: 1, beforeOutput: true, killed: false }
    ])
  })

  it('meldet ein fehlendes ConPTY nur einmal', () => {
    const sent: PtyMessage[] = []
    const host = ptyHost({
      send: (message) => sent.push(message),
      spawn: () => fakePty(1),
      conpty: () => ({ present: false, path: 'fehlt.dll' }),
      killProcess: vi.fn(),
      batchMs: 5
    })
    host.handle({ kind: 'start', id: 1, file: 'claude', args: [], options: {} })
    host.handle({ kind: 'start', id: 2, file: 'claude', args: [], options: {} })
    expect(sent.filter(({ kind }) => kind === 'conpty-missing')).toHaveLength(1)
  })
})

describe('Nach der Beta von node-pty (Feinschliff 02)', () => {
  it('„force“ mit PID 0 beendet nicht den Helfer selbst, sondern holt das eine kill nach', () => {
    // Unter der Beta ist pty.pid 0, bis der Prozess steht. process.kill(0) träfe den Helfer.
    const { host, ptys, start, killProcess } = setup(() => 0)
    start(1)
    host.handle({ kind: 'force', id: 1 })
    expect(killProcess).not.toHaveBeenCalled()
    expect(ptys[0]!.kill).toHaveBeenCalledOnce()
    host.handle({ kind: 'kill', id: 1 })
    host.handle({ kind: 'force', id: 1 })
    expect(ptys[0]!.kill).toHaveBeenCalledOnce()
    expect(killProcess).not.toHaveBeenCalled()
  })

  it('endet der Prozess vor der ersten Ausgabe, meldet der Helfer das mit Code im Ende (Start gescheitert)', () => {
    const { sent, ptys, start } = setup()
    start(1)
    ptys[0]!.end(-1)
    expect(sent.at(-1)).toEqual({ kind: 'exit', id: 1, exitCode: -1, beforeOutput: true, killed: false })
  })

  it('nach der ersten Ausgabe oder nach kill ist ein Ende kein gescheiterter Start', () => {
    const { host, sent, ptys, start } = setup()
    start(1)
    start(2)
    ptys[0]!.output('hallo')
    ptys[0]!.end(1)
    host.handle({ kind: 'kill', id: 2 })
    ptys[1]!.end(1)
    expect(sent.filter(({ kind }) => kind === 'exit')).toEqual([
      { kind: 'exit', id: 1, exitCode: 1, beforeOutput: false, killed: false },
      { kind: 'exit', id: 2, exitCode: 1, beforeOutput: true, killed: true }
    ])
  })

  it('beantwortet DA1 im Vorspann des ConPTY sofort und schickt den Rest mit der ersten Ausgabe', () => {
    const { sent, ptys, start } = setup()
    start(1)
    start(2)
    // So kommt der Vorspann mit node-pty 1.2.0-beta.19: zwei Stücke vor claude.
    for (const pty of [ptys[0]!, ptys[1]!]) {
      pty.output('\u001b[1t')
      pty.output('\u001b[c\u001b[?1004h\u001b[?9001h')
    }
    expect(ptys[0]!.write).toHaveBeenCalledWith(DA1_ANSWER)
    expect(ptys[1]!.write).toHaveBeenCalledWith(DA1_ANSWER)
    expect(sent.filter(({ kind }) => kind === 'data')).toEqual([])
    ptys[1]!.output('Hallo')
    expect(sent.filter(({ kind }) => kind === 'data')).toEqual([
      { kind: 'data', id: 2, data: '\u001b[1t\u001b[?1004h\u001b[?9001hHallo' }
    ])
    // Der Vorspann allein ist keine Ausgabe von claude.
    ptys[0]!.end(1)
    expect(sent).toContainEqual({ kind: 'exit', id: 1, exitCode: 1, beforeOutput: true, killed: false })
  })

  it('eine spätere Abfrage geht wie jede Ausgabe an die Oberfläche', () => {
    vi.useFakeTimers()
    try {
      const { sent, ptys, start } = setup()
      start(1)
      ptys[0]!.output('Hallo')
      ptys[0]!.output('\u001b[c')
      vi.advanceTimersByTime(5)
      expect(ptys[0]!.write).not.toHaveBeenCalled()
      expect(
        sent.filter(({ kind }) => kind === 'data').map((message) => message.kind === 'data' && message.data)
      ).toEqual(['Hallo', '\u001b[c'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('killed heißt: die App hat das Ende verlangt, mit kill oder force', () => {
    const { host, sent, ptys, start } = setup()
    start(1)
    start(2)
    host.handle({ kind: 'force', id: 1 })
    ptys[0]!.end(1)
    ptys[1]!.end(1)
    expect(sent.filter(({ kind }) => kind === 'exit')).toEqual([
      { kind: 'exit', id: 1, exitCode: 1, beforeOutput: true, killed: true },
      { kind: 'exit', id: 2, exitCode: 1, beforeOutput: true, killed: false }
    ])
  })

  it('zählt verschluckte Fehler und nennt sie mit dem Ende', () => {
    const { host, sent, ptys, start } = setup()
    start(1)
    ptys[0]!.write.mockImplementation(() => {
      throw new Error('weg')
    })
    host.handle({ kind: 'write', id: 1, data: 'a' })
    host.handle({ kind: 'write', id: 1, data: 'b' })
    ptys[0]!.output('x')
    ptys[0]!.end(0)
    expect(sent.at(-1)).toEqual({
      kind: 'exit',
      id: 1,
      exitCode: 0,
      beforeOutput: false,
      killed: false,
      swallowed: { write: 2 }
    })
  })
})

describe('Beenden einer angehaltenen PTY (Flusskontrolle, terminal/42)', () => {
  /** Mit voller Leitung kann das Schließen des ConPTY hängen: kill erst, wenn wieder gelesen wird. */
  function paused() {
    vi.useFakeTimers()
    const setupResult = setup()
    setupResult.start(1)
    setupResult.host.handle({ kind: 'pause', id: 1 })
    return setupResult
  }

  it('angehalten: erst weiterlesen, das kill der PTY erst nach der nächsten Ausgabe, im Durchlauf danach', () => {
    try {
      const { host, ptys } = paused()
      const pty = ptys[0]!
      host.handle({ kind: 'kill', id: 1 })
      expect(pty.resume).toHaveBeenCalledOnce()
      expect(pty.kill).not.toHaveBeenCalled()
      pty.output('Rest aus der Leitung')
      expect(pty.kill).not.toHaveBeenCalled()
      vi.advanceTimersByTime(0)
      expect(pty.kill).toHaveBeenCalledOnce()
      vi.advanceTimersByTime(DRAIN_LIMIT_MS)
      expect(pty.kill).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })

  it('wie vom Hauptprozess: resume und gleich danach kill; ohne Ausgabe schließt es nach der Frist', () => {
    try {
      const { host, ptys } = paused()
      const pty = ptys[0]!
      host.handle({ kind: 'resume', id: 1 })
      host.handle({ kind: 'kill', id: 1 })
      expect(pty.resume).toHaveBeenCalledOnce()
      expect(pty.kill).not.toHaveBeenCalled()
      vi.advanceTimersByTime(DRAIN_LIMIT_MS - 1)
      expect(pty.kill).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(pty.kill).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })

  it('force trifft den Prozess sofort, auch während das kill wartet; kill der PTY bleibt eins', () => {
    try {
      const { host, ptys, killProcess } = paused()
      host.handle({ kind: 'kill', id: 1 })
      host.handle({ kind: 'force', id: 1 })
      expect(killProcess).toHaveBeenCalledWith(100)
      ptys[0]!.output('x')
      vi.advanceTimersByTime(DRAIN_LIMIT_MS)
      expect(ptys[0]!.kill).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })

  it('endet der Prozess, bevor das kill dran ist, ruft es kill der PTY nicht mehr (#983)', () => {
    try {
      const { host, sent, ptys } = paused()
      host.handle({ kind: 'kill', id: 1 })
      ptys[0]!.output('letzte Zeile')
      ptys[0]!.end(0)
      vi.advanceTimersByTime(DRAIN_LIMIT_MS)
      expect(ptys[0]!.kill).not.toHaveBeenCalled()
      expect(sent.at(-1)).toMatchObject({ kind: 'exit', id: 1, killed: true })
    } finally {
      vi.useRealTimers()
    }
  })

  it('wirft das aufgeschobene kill, zählt der Helfer es und läuft weiter', () => {
    try {
      const { host, sent, ptys } = paused()
      ptys[0]!.kill.mockImplementation(() => {
        throw new Error('schon zu')
      })
      host.handle({ kind: 'kill', id: 1 })
      expect(() => vi.advanceTimersByTime(DRAIN_LIMIT_MS)).not.toThrow()
      ptys[0]!.end(1)
      expect(sent.at(-1)).toMatchObject({ kind: 'exit', id: 1, swallowed: { kill: 1 } })
    } finally {
      vi.useRealTimers()
    }
  })

  it('nach dem verlangten Ende hält nichts mehr an, sonst käme das Ende nie an', () => {
    const { host, ptys, start } = setup()
    start(1)
    host.handle({ kind: 'kill', id: 1 })
    host.handle({ kind: 'pause', id: 1 })
    expect(ptys[0]!.pause).not.toHaveBeenCalled()
    expect(ptys[0]!.kill).toHaveBeenCalledOnce()
  })

  it('liest die PTY, schließt kill sofort wie bisher', () => {
    const { host, ptys, start } = setup()
    start(1)
    host.handle({ kind: 'pause', id: 1 })
    host.handle({ kind: 'resume', id: 1 })
    ptys[0]!.output('wieder da')
    host.handle({ kind: 'kill', id: 1 })
    expect(ptys[0]!.kill).toHaveBeenCalledOnce()
  })
})

describe('Bündeln der Ausgabe (Feinschliff 08)', () => {
  const data = (sent: PtyMessage[]) => sent.filter(({ kind }) => kind === 'data')

  it('das erste Stück nach einer Pause sofort, was danach kommt, 5 ms gesammelt, in der Reihenfolge', () => {
    vi.useFakeTimers()
    try {
      const { sent, ptys, start } = setup()
      start(1)
      start(2)
      // Ein Tastendruck kommt ohne Wartezeit zurück.
      ptys[0]!.output('a')
      ptys[1]!.output('x')
      expect(data(sent)).toEqual([
        { kind: 'data', id: 1, data: 'a' },
        { kind: 'data', id: 2, data: 'x' }
      ])
      ptys[0]!.output('b')
      vi.advanceTimersByTime(4)
      ptys[0]!.output('c')
      expect(data(sent)).toHaveLength(2)
      vi.advanceTimersByTime(1)
      expect(data(sent).at(-1)).toEqual({ kind: 'data', id: 1, data: 'bc' })
      // Solange Ausgabe kommt, bleibt es beim Takt.
      ptys[0]!.output('d')
      expect(data(sent)).toHaveLength(3)
      vi.advanceTimersByTime(5)
      expect(data(sent).at(-1)).toEqual({ kind: 'data', id: 1, data: 'd' })
      // Nach einem ruhigen Takt geht das nächste wieder sofort.
      vi.advanceTimersByTime(5)
      ptys[0]!.output('e')
      expect(data(sent).at(-1)).toEqual({ kind: 'data', id: 1, data: 'e' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('schickt das letzte Stück sofort vor dem Ende', () => {
    vi.useFakeTimers()
    try {
      const { sent, ptys, start } = setup()
      start(1)
      ptys[0]!.output('Tschüss')
      ptys[0]!.end(0)
      expect(sent.slice(-2)).toEqual([
        { kind: 'data', id: 1, data: 'Tschüss' },
        { kind: 'exit', id: 1, exitCode: 0, beforeOutput: false, killed: false }
      ])
      vi.advanceTimersByTime(10)
      expect(data(sent)).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('ein Zeichen aus zwei Hälften bleibt ganz, auch über die Grenze eines Stücks', () => {
    vi.useFakeTimers()
    try {
      const { sent, ptys, start } = setup()
      start(1)
      const crab = '🦀'
      ptys[0]!.output(`a${crab[0]}`)
      vi.advanceTimersByTime(5)
      ptys[0]!.output(`${crab[1]}b`)
      vi.advanceTimersByTime(5)
      expect(data(sent).map((message) => message.kind === 'data' && message.data)).toEqual(['a', `${crab}b`])
    } finally {
      vi.useRealTimers()
    }
  })

  it('läuft nicht leer weiter, solange nur eine Zeichenhälfte wartet (Nachlauf 02)', () => {
    vi.useFakeTimers()
    try {
      const { sent, ptys, start } = setup()
      start(1)
      const crab = '🦀'
      ptys[0]!.output(`a${crab[0]}`)
      vi.advanceTimersByTime(5)
      expect(vi.getTimerCount()).toBe(0)
      // Die zweite Hälfte kommt später und geht sofort, mit der ersten.
      vi.advanceTimersByTime(1000)
      ptys[0]!.output(`${crab[1]}`)
      expect(data(sent).map((message) => message.kind === 'data' && message.data)).toEqual(['a', crab])
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Absturz des Helfers (Nachlauf 02)', () => {
  it('schreibt den Stack auch auf stderr und beendet erst im nächsten Takt, damit die Nachricht ankommt', () => {
    const post = vi.fn()
    const writeStderr = vi.fn()
    const exit = vi.fn()
    let later: (() => void) | undefined
    fatalExit(new Error('kaputt'), { post, writeStderr, exit, defer: (run) => (later = run) })
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'fatal', stack: expect.stringContaining('kaputt') })
    )
    expect(writeStderr).toHaveBeenCalledWith(expect.stringContaining('kaputt'))
    expect(exit).not.toHaveBeenCalled()
    later?.()
    expect(exit).toHaveBeenCalledWith(1)
  })

  it('beendet auch, wenn das Senden scheitert', () => {
    const exit = vi.fn()
    fatalExit('Text', {
      post: () => {
        throw new Error('Port zu')
      },
      writeStderr: vi.fn(),
      exit,
      defer: (run) => run()
    })
    expect(exit).toHaveBeenCalledWith(1)
  })
})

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
    const { start } = setup(() => 200, jobs)
    start(1)
    expect(contained).toEqual([200])
  })

  it('nach kill endet der ganze Baum 1 s später hart, auch wenn der Prozess schon geendet hat', () => {
    vi.useFakeTimers()
    try {
      const { jobs, events } = fakeJobs()
      const { host, ptys, start } = setup(() => 200, jobs)
      start(1)
      host.handle({ kind: 'kill', id: 1 })
      ptys[0]!.end(0)
      vi.advanceTimersByTime(TREE_KILL_AFTER_MS - 1)
      expect(events).toEqual([])
      vi.advanceTimersByTime(1)
      expect(events).toEqual(['terminate 200'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('angehalten: kill liest erst weiter (terminal/42), die Sekunde bis zum Baum zählt trotzdem ab dem kill', () => {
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
  it('die flachsten zuerst, ohne den Prozess des Terminals; nur der Dateiname; verwaiste danach', () => {
    const found = [
      { pid: 30, ppid: 20, name: 'C:\\x\\esbuild.exe' },
      { pid: 200, ppid: 1, name: 'C:\\Windows\\System32\\cmd.exe' },
      { pid: 40, ppid: 999, name: 'verwaist.exe' },
      { pid: 20, ppid: 200, name: 'C:\\Programme\\nodejs\\node.exe' },
      { pid: 21, ppid: 200, name: 'git.exe' }
    ]
    expect(descendants(200, found)).toEqual([
      { command: 'node.exe' },
      { command: 'git.exe' },
      { command: 'esbuild.exe' },
      { command: 'verwaist.exe' }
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
      processes: [{ command: 'node.exe' }]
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
