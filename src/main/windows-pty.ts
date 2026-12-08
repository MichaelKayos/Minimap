import { EventEmitter } from 'node:events'
import { utilityProcess, type UtilityProcess } from 'electron'
import { CONNECTION_LOST_EXIT_CODE } from '../shared/terminal'
import { logError, logInfo } from './logger'
import { messages } from '../shared/i18n/current'
import { timeOperation } from '../shared/timing'
import type { HelperSpawner } from './adapters/node-pty/win32-transition'
import helperPath from './windows-pty-process?modulePath'
import type { PtyMessage, PtyRequest } from './windows-pty-host'

/** Ein Terminal im Helfer, aus Sicht des Hauptprozesses. */
interface Terminal {
  events: EventEmitter
  exited: boolean
  finish(exit: { exitCode: number; signal?: number }): void
  started(): void
}

/** Ein laufender Helfer und die Terminals, die zu ihm gehören. */
interface Helper {
  child: UtilityProcess
  terminals: Map<number, Terminal>
  /** Terminals, die in Folge nicht aufgingen; ein gelungener Start setzt sie zurück. */
  failedOpens: number
}

/** Kein Herzschlag nötig: `utilityProcess` meldet sein Ende. Text in der Sprache der App. */
const lostMessage = (): string => `\r\n${messages().failures.terminal.connectionLost}\r\n`
/** Stürzt der Helfer so schnell nach seinem Start ab, startet er erst mit dem nächsten Terminal neu. */
const RESTART_COOLDOWN_MS = 1_000
/** Steht ein Terminal so lange nicht, gilt der Helfer als hängend. */
const START_LIMIT_MS = 30_000
/**
 * Gehen so viele Terminals in Folge nicht auf, startet der Helfer neu. Gesehen:
 * `new Worker` scheitert mit `EINVAL` bei vollem Speicher, und node-pty lässt die
 * Pseudokonsole offen (Nachlauf 02). Die übrigen Terminals hängen danach neu an.
 */
const FAILED_OPENS_BEFORE_RESTART = 3
/** So viel vom Ende von stderr kommt beim Absturz ins Protokoll. */
const STDERR_TAIL = 2_000

let helper: Helper | undefined
let stopping = false
let nextId = 0
/** Fehlt das mitgelieferte ConPTY, steht das einmal im Protokoll, nicht je Terminal. */
let reportedMissingConpty = false

/** Eine Nachricht, die zu einem Terminal gehört. */
type TerminalMessage = Extract<PtyMessage, { id: number }>

function handleMessage(current: Helper, message: PtyMessage): void {
  if (message.kind === 'hello') {
    logInfo('ConPTY-Helfer gestartet', {
      nodePty: message.nodePty,
      conpty: message.conpty.present ? 'mitgeliefert' : 'eingebaut',
      ...(message.conpty.present ? {} : { missing: message.conpty.path })
    })
  } else if (message.kind === 'fatal') {
    logError('ConPTY-Helfer: Ausnahme', message.stack)
  } else if (message.kind === 'conpty-missing') {
    if (!reportedMissingConpty) logError('Mitgeliefertes ConPTY fehlt, Terminals laufen mit dem eingebauten', message.path)
    reportedMissingConpty = true
  } else {
    const terminal = current.terminals.get(message.id)
    if (terminal) handleTerminalMessage(current, terminal, message)
  }
}

function handleTerminalMessage(current: Helper, terminal: Terminal, message: TerminalMessage): void {
  if (message.kind === 'started') {
    current.failedOpens = 0
    terminal.started()
  } else if (message.kind === 'data') terminal.events.emit('data', message.data)
  else if (message.kind === 'open-failed') openFailed(current, terminal, message.error)
  else if (message.kind === 'start-failed') {
    logError('Terminal-Start gescheitert', `Code ${message.exitCode}`)
    terminal.events.emit('data', `${messages().failures.terminal.startFailed(message.exitCode)}\r\n`)
  } else {
    if (message.swallowed) {
      const counts = Object.entries(message.swallowed).map(([operation, count]) => `${operation} ${count}`)
      logError('ConPTY-Helfer: verschluckte Fehler', counts.join(', '))
    }
    terminal.finish(message)
  }
}

/** Gehen zu viele Terminals in Folge nicht auf, startet der Helfer neu. */
function openFailed(current: Helper, terminal: Terminal, error: string): void {
  logError('Terminal öffnen', error)
  terminal.events.emit('data', `${messages().failures.terminal.openFailed(error)}\r\n`)
  if (++current.failedOpens >= FAILED_OPENS_BEFORE_RESTART) {
    logError('ConPTY-Helfer wird neu gestartet', `${current.failedOpens} Terminals in Folge nicht geöffnet`)
    current.failedOpens = 0
    current.child.kill()
  }
}

/**
 * Startet den Helfer für alle Terminals, falls er nicht schon läuft. Die App
 * ruft das unter Windows beim Start, damit das erste Terminal nicht auf ihn
 * wartet.
 */
export function startPtyHelper(): UtilityProcess {
  return runningHelper().child
}

function runningHelper(): Helper {
  if (helper) return helper
  stopping = false
  // stderr lesen: Stürzt der Helfer ab, steht das Ende davon im Protokoll. stdout
  // liest niemand; eine Leitung dafür könnte volllaufen und den Helfer anhalten.
  const child = utilityProcess.fork(helperPath, [], { serviceName: 'Minimap ConPTY', stdio: ['ignore', 'ignore', 'pipe'] })
  const startedAt = Date.now()
  const current: Helper = { child, terminals: new Map(), failedOpens: 0 }
  helper = current
  let stderr = ''
  child.stderr?.on('data', (chunk: Buffer) => {
    stderr = (stderr + chunk.toString()).slice(-STDERR_TAIL)
  })
  child.on('message', (message: PtyMessage) => handleMessage(current, message))
  child.on('exit', (code) => {
    if (helper === current) helper = undefined
    // Alle Terminals dieses Helfers enden. Die Sessions gehören Claude Code und laufen weiter.
    const lost = [...current.terminals.values()]
    current.terminals.clear()
    for (const terminal of lost) {
      terminal.events.emit('data', lostMessage())
      terminal.finish({ exitCode: CONNECTION_LOST_EXIT_CODE })
    }
    if (stopping) return
    const tail = stderr.trim()
    logError('ConPTY-Helfer unerwartet beendet', `Code ${code}, ${lost.length} Terminals${tail ? `, stderr: ${tail}` : ''}`)
    if (Date.now() - startedAt >= RESTART_COOLDOWN_MS) runningHelper()
  })
  return current
}

/** Beim Beenden der App, nachdem die Terminals geendet haben. */
export function stopPtyHelper(): void {
  stopping = true
  helper?.child.kill()
  helper = undefined
}

/** ConPTY lädt native Bibliotheken. Alle Terminals laufen in einem gemeinsamen Helfer. */
export const spawnWindowsPty: HelperSpawner = (file, args, options) => {
  const { child, terminals } = runningHelper()
  const id = ++nextId
  const events = new EventEmitter()
  let killed = false
  let markStarted!: (running: boolean) => void
  const ready = new Promise<boolean>((resolve) => (markStarted = resolve))
  void timeOperation('terminal:conpty-start', () => ready)
  // Steht das Terminal nach 30 s nicht, hängt der Helfer: Er wird beendet, und
  // „Verbindung verloren“ greift für alle seine Terminals.
  const starting = setTimeout(() => {
    events.emit('data', `${messages().failures.terminal.connectTimeout}\r\n`)
    terminal.finish({ exitCode: 1 })
    logError('ConPTY-Helfer hängt', `Terminal stand nach ${START_LIMIT_MS / 1000} s nicht`)
    child.kill()
  }, START_LIMIT_MS)

  const terminal: Terminal = {
    events,
    exited: false,
    started() {
      clearTimeout(starting)
      markStarted(true)
    },
    finish(exit) {
      if (terminal.exited) return
      terminal.exited = true
      terminals.delete(id)
      clearTimeout(starting)
      markStarted(false)
      events.emit('exit', exit)
    }
  }
  terminals.set(id, terminal)

  function send(request: PtyRequest): void {
    if (!terminal.exited) child.postMessage(request)
  }

  function subscribe<T>(name: string, listener: (event: T) => void) {
    events.on(name, listener)
    return { dispose: () => { events.off(name, listener) } }
  }

  try {
    // process.env ist ein spezielles Node-Objekt und nicht per IPC klonbar.
    send({ kind: 'start', id, file, args, options: { ...options, ...(options.env === undefined ? {} : { env: { ...options.env } }) } })
  } catch (error) {
    terminals.delete(id)
    clearTimeout(starting)
    markStarted(false)
    throw error
  }

  return {
    ready,
    write: (data) => send({ kind: 'write', id, data }),
    resize: (cols, rows) => send({ kind: 'resize', id, cols, rows }),
    kill() {
      // Die zweite Stufe beim Beenden trifft den Prozess, nicht noch einmal die PTY:
      // Ein zweites kill lässt node-pty mit dem mitgelieferten ConPTY abstürzen (#983).
      send({ kind: killed ? 'force' : 'kill', id })
      killed = true
    },
    onData: (listener) => subscribe('data', listener),
    onExit: (listener) => subscribe('exit', listener)
  }
}
