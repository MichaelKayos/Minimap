/**
 * Die Konformitätssuite gegen den Windows-Adapter (`windowsPty`) mit einer
 * Schleife statt ConPTY (architecture/58): Ein nachgebauter `utilityProcess` führt
 * den echten Helfer `ptyHost` aus, Nachrichten gehen in beide Richtungen
 * später und als Kopie wie über IPC, und `spawn` im Helfer startet ein
 * geskriptetes Programm (`tests/pty/scripted.ts`). Läuft in `npm run check`
 * unter jedem System. Die Suite gegen echtes ConPTY läuft mit Electron in
 * `conformance.win32.pty.test.ts` (testarchitektur/16).
 */
import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, vi } from 'vitest'
import { describeConformance, type ConformanceDriver } from '@tests/pty/conformance'
import { scriptedProcess, type ScriptedProcess } from '@tests/pty/scripted'
import type { ConformanceProgram } from '@tests/pty/programs'
import { ptyHost, type PtyMessage, type PtyRequest } from '@src/main/adapters/node-pty/win32/host'
import { windowsPty } from '@src/main/adapters/node-pty/win32/pty'

/** Wie lange der Adapter auf den Start eines Terminals wartet (`START_LIMIT_MS` in `win32/pty.ts`). */
const START_LIMIT_MS = 30_000

/** Was der nachgebaute `utilityProcess.fork` startet; die Sitzung setzt es. */
const helpers = vi.hoisted(() => ({ fork: (): unknown => undefined }))
vi.mock('electron', () => ({
  utilityProcess: { fork: () => helpers.fork() }
}))
vi.mock('@src/main/adapters/node-pty/win32/process?modulePath', () => ({ default: 'helper.js' }))
vi.mock('@src/shared/util/timing', () => ({
  timeOperation: (_name: string, run: () => unknown) => run()
}))

const log = { error: () => {}, warn: () => {}, info: () => {}, debug: () => {} }

// Die Frist für den Start (30 s) lässt `passStartLimit` verstreichen; sonst läuft die Zeit mit.
beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }))
afterEach(() => void vi.useRealTimers())

/** Später und als Kopie, wie eine Nachricht über IPC. */
const deliver = <T>(message: T, receive: (message: T) => void): void =>
  void setTimeout(() => receive(structuredClone(message)))

/** Ein Terminal im Helfer: sein Programm und was an rohen Kills ankam (`close`: die Pseudokonsole, `process`: der Prozess). */
interface Launch {
  program: ConformanceProgram
  kills: string[]
}

/** Ein Helfer mit dem echten `ptyHost`, dessen Terminals geskriptete Programme sind. */
function fakeHelper(launches: Map<string, Launch>) {
  const child = Object.assign(new EventEmitter(), { stderr: new EventEmitter(), postMessage, kill: () => crash(0) })
  const byPid = new Map<number, { process: ScriptedProcess; kills: string[] }>()
  let alive = true

  const host = ptyHost({
    send: (message: PtyMessage) => deliver(message, (copy) => alive && child.emit('message', copy)),
    spawn(file, args, options) {
      const launch = launches.get(file)
      if (!launch) throw new Error(`Unbekanntes Programm ${file}`)
      const process = scriptedProcess(launch.program, {
        args: typeof args === 'string' ? [args] : args,
        cwd: options.cwd ?? '',
        env: (options.env ?? {}) as Record<string, string>,
        cols: options.cols ?? 0,
        rows: options.rows ?? 0
      })
      byPid.set(process.pid, { process, kills: launch.kills })
      return {
        pid: process.pid,
        write: (data) => process.write(data),
        resize: (cols, rows) => process.resize(cols, rows),
        pause: () => process.pause(),
        resume: () => process.resume(),
        kill() {
          launch.kills.push('close')
          // Wie ConPTY: Liegt ungelesene Ausgabe in der Leitung, kann das Schließen hängen,
          // und mit ihm der ganze Helfer (terminal/42).
          if (process.holding()) return hang()
          process.signal('hangup')
        },
        onData: (listener) => process.onData(listener),
        onExit: (listener) => process.onExit(listener),
        onError() {}
      }
    },
    conpty: () => ({ present: true, path: 'conpty.dll' }),
    killProcess(pid) {
      const target = byPid.get(pid)
      target?.kills.push('process')
      target?.process.signal('force')
    },
    batchMs: 5
  })

  function postMessage(request: PtyRequest): void {
    // Ein Helfer, der hängt: Den Start dieses Programms bekommt er nie zu sehen.
    if (request.kind === 'start' && launches.get(request.file)?.program.kind === 'never-starts') return
    deliver(request, (copy) => alive && host.handle(copy))
  }

  /** Der Helfer hängt: Er nimmt nichts mehr an und meldet nichts mehr, auch kein Ende. */
  function hang(): void {
    alive = false
  }

  function crash(code: number): void {
    if (!alive) return
    alive = false
    setTimeout(() => child.emit('exit', code))
  }

  return { child, crash }
}

const driver: ConformanceDriver = {
  open() {
    const workDir = 'C:\\Arbeits Ordner'
    const launches = new Map<string, Launch>()
    let current: ReturnType<typeof fakeHelper> | undefined
    helpers.fork = () => (current = fakeHelper(launches)).child
    const port = windowsPty(log)
    return {
      workDir,
      spawn(program, cols, rows, tree) {
        const file = `programm-${launches.size + 1}.exe`
        const kills: string[] = []
        launches.set(file, { program, kills })
        const args = program.kind === 'show-launch' ? program.args : []
        const env = program.kind === 'show-launch' ? { MINIMAP_PROBE: program.probe } : {}
        return { pty: port.spawn({ file, args, cwd: workDir, env, cols, rows, tree }), rawKills: kills }
      },
      shutdown: () => port.shutdown(),
      beginQuit: () => port.beginQuit(),
      helper: {
        passStartLimit: () => void vi.advanceTimersByTime(START_LIMIT_MS),
        crash: () => current?.crash(1)
      },
      cleanup: () => port.shutdown()
    }
  }
}

describeConformance('PtyPort-Konformität: Windows-Adapter über eine Schleife', driver, { helper: true })
