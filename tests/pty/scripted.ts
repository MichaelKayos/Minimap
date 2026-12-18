/**
 * Ein geskriptetes Programm in einer PTY, wie node-pty es den Adaptern zeigt:
 * Ausgabe und Ende kommen später (nie während `spawn`), `resize` wirft bei
 * Größen unter 1 wie node-pty, ein Signal beendet das Programm, außer es
 * ignoriert es. Die Schleifen-Treiber der Konformitätssuite (architecture/58)
 * verdrahten es mit `unixPty` und mit dem Helfer `ptyHost`.
 */
import { StringDecoder } from 'node:string_decoder'
import { byKind, launchReport, type ConformanceProgram, type ProgramHandlers } from './programs'

export type ProgramSignal = 'hangup' | 'terminate' | 'force'

interface ScriptedLaunch {
  args: readonly string[]
  cwd: string
  env: Record<string, string>
  cols: number
  rows: number
}

export interface ScriptedProcess {
  readonly pid: number
  write(data: string): void
  resize(cols: number, rows: number): void
  /**
   * Wie node-pty: Angehalten bleibt Ausgabe liegen, bis `resume`. Wie bei einem
   * Socket kommt sie erst später, nicht im Aufruf von `resume`.
   */
  pause(): void
  resume(): void
  /** Ob Ausgabe in der Leitung liegt, die niemand liest: angehalten oder noch nicht abgeholt. */
  holding(): boolean
  signal(signal: ProgramSignal): void
  onData(listener: (data: string) => void): void
  onExit(listener: (exit: { exitCode: number; signal?: number }) => void): void
}

/** Die Nummern wie unter Unix; das Ende eines Programms, das ein Signal beendet, trägt sie. */
const SIGNAL_NUMBERS: Record<ProgramSignal, number> = { hangup: 1, terminate: 15, force: 9 }

/** So groß ist ein Stück roher Ausgabe bei viel Text; krumm, damit die Grenzen nirgends passen. */
const PIECE = 4093

let nextPid = 1000

const later = (run: () => void, ms = 0): void => void setTimeout(run, ms)

/** Startet `program`. Wirft für `unopenable`, wie ein `spawn`, der die PTY nicht anlegen kann. */
export function scriptedProcess(program: ConformanceProgram, launch: ScriptedLaunch): ScriptedProcess {
  if (program.kind === 'unopenable') throw new Error('Simuliert: Die PTY lässt sich nicht anlegen')
  const dataListeners: Array<(data: string) => void> = []
  const exitListeners: Array<(exit: { exitCode: number; signal?: number }) => void> = []
  let size: [number, number] = [launch.cols, launch.rows]
  let ended = false
  /** Angehalten: was das Programm schrieb, bis `resume`. */
  let held: string[] | undefined
  let pendingExit: (() => void) | undefined
  /** Ein `resume`, dessen Ausgabe noch nicht abgeholt ist. */
  let drain: object | undefined

  const emit = (data: string): void => {
    if (held) held.push(data)
    else if (!ended) for (const listener of dataListeners) listener(data)
  }
  const exit = (exitCode: number, signal?: ProgramSignal): void => {
    if (ended) return
    // Angehalten käme das Ende nicht durch (wie ein Socket, der nicht gelesen wird).
    if (held) return void (pendingExit = () => exit(exitCode, signal))
    ended = true
    const result = signal ? { exitCode: 0, signal: SIGNAL_NUMBERS[signal] } : { exitCode }
    for (const listener of exitListeners) listener(result)
  }

  byKind(programs, program, { emit, exit, size: () => size, launch })

  return {
    pid: ++nextPid,
    write(data) {
      if (!ended && program.kind === 'echo-input') later(() => emit(data))
    },
    resize(cols, rows) {
      // Wie node-pty: Eine Größe unter 1 ist ein Fehler.
      if (!(cols > 0 && rows > 0)) throw new Error('resizing must be done using positive cols and rows')
      size = [cols, rows]
    },
    pause() {
      drain = undefined
      held ??= []
    },
    resume() {
      if (!held || drain) return
      const token = {}
      drain = token
      later(() => {
        // Inzwischen wieder angehalten: Was wartete, wartet weiter.
        if (drain !== token) return
        drain = undefined
        const waiting = held ?? []
        held = undefined
        waiting.forEach(emit)
        const finish = pendingExit
        pendingExit = undefined
        finish?.()
      })
    },
    holding: () => !!held?.length,
    signal(signal) {
      if (program.kind === 'stubborn' && signal !== 'force') return
      later(() => exit(0, signal))
    },
    onData: (listener) => void dataListeners.push(listener),
    onExit: (listener) => void exitListeners.push(listener)
  }
}

interface Script {
  emit(data: string): void
  exit(code: number): void
  size(): [number, number]
  launch: ScriptedLaunch
}

const still = (): void => {}

/** Was das Programm von sich aus tut, ohne Eingabe und Signale. sleep, echo-input, never-starts: still, bis ein Signal kommt. */
const programs: ProgramHandlers<[Script], void> = {
  sleep: still,
  'echo-input': still,
  'never-starts': still,
  unopenable: still,
  exit: (program, { exit }) => later(() => exit(program.code)),
  // Fehlt das Programm, endet es wie unter node-pty, mit Code 1.
  missing: (_program, { exit }) => later(() => exit(1)),
  print: (program, { emit, exit }) => later(() => (emit(program.text), exit(program.code))),
  repeat: (program, script) => pieces(program.text.repeat(program.times), script),
  'split-utf8': (program, script) => bytewise(program.text, script),
  cut({ text, at }, { emit, exit }) {
    later(() => emit(text.slice(0, at)))
    later(() => (emit(text.slice(at)), exit(0)), 20)
  },
  stubborn: (_program, { emit }) => later(() => emit('ready')),
  // Nur für Treiber mit echten Prozessen (`needs: processes`); hier still wie sleep.
  tree: still,
  // Nur für Treiber, deren Programme Kindprozesse zeigen (`needs: tree`); hier still wie sleep.
  child: still,
  'size-report': (_program, { emit, exit, size }) =>
    later(() => {
      const [cols, rows] = size()
      emit(`${rows} ${cols}\r\n`)
      exit(0)
    }, 30),
  'show-launch'(_program, { emit, exit, launch: { args, cwd, env } }) {
    // Die PTY macht aus jedem Zeilenumbruch der Ausgabe CR LF (onlcr).
    later(() => (emit(launchReport(args, cwd, env['MINIMAP_PROBE'] ?? '').replaceAll('\n', '\r\n')), exit(0)))
  }
}

/** Viel Ausgabe in Stücken, je ein Zeitgeber, und gleich nach dem letzten das Ende. */
function pieces(text: string, { emit, exit }: Script): void {
  const step = (from: number): void => {
    emit(text.slice(from, from + PIECE))
    if (from + PIECE < text.length) later(() => step(from + PIECE))
    else exit(0)
  }
  later(() => step(0))
}

/** Die UTF-8-Bytes einzeln mit Pause; dekodiert wie in node-pty (`setEncoding('utf8')`). */
function bytewise(text: string, { emit, exit }: Script): void {
  const decoder = new StringDecoder('utf8')
  const bytes = [...Buffer.from(text, 'utf8')]
  bytes.forEach((byte, index) =>
    later(() => {
      const decoded = decoder.write(Buffer.from([byte]))
      if (decoded) emit(decoded)
    }, index * 5)
  )
  later(() => exit(0), bytes.length * 5)
}
