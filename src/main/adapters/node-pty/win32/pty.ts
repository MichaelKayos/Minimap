/**
 * PTY unter Windows: Alle Terminals laufen in einem gemeinsamen Helfer
 * (`process.ts`, ein `utilityProcess`). ConPTY lädt native Bibliotheken, und
 * node-pty ist nicht für mehrere Threads gebaut; ein eigener Prozess ist der
 * erprobte Weg (VS Code: `ptyHostMain.ts`).
 *
 * hangup und terminate sind das erste `kill` (schließt die Pseudokonsole),
 * force beendet danach den Prozess. Ein zweites Schließen gibt es nie: Es ließe
 * node-pty mit dem mitgelieferten ConPTY abstürzen (#983).
 *
 * Fehler beim Start sind Fakten im `PtyExit`; den Text im Terminal baut der
 * Aufrufer mit `terminalNotice` (`src/shared/terminal-notice.ts`).
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { utilityProcess, type UtilityProcess } from 'electron'
import { timeOperation } from '../../../../shared/util/timing'
import type { Logger } from '../../../ports/logger'
import type { PtyExit, PtyPort, PtyProcess, PtyProcessEnd } from '../../../ports/pty'
import { openFailedPty, ptyHandle, unstartedPty } from '../handle'
import { rememberTerminal } from '../../process-start'
import { helperRestarts } from './helper-restarts'
import { helperExits } from './helper-exits'
import helperPath from './process?modulePath'
import type { PtyMessage, PtyRequest } from './host'

/** Ein Terminal im Helfer, aus Sicht des Hauptprozesses. */
interface Terminal {
  exited: boolean
  containedPid?: number
  forget?: () => void
  report?: (pid: number) => void
  lost(): void
  data(text: string): void
  finish(exit: PtyExit, processEnd?: PtyProcessEnd): void
  rootPid?: number
  started(): void
}

/** Ein laufender Helfer und die Terminals, die zu ihm gehören. */
interface Helper {
  child: UtilityProcess
  terminals: Map<number, Terminal>
  /** Terminals, die in Folge nicht aufgingen; ein gelungener Start setzt sie zurück. */
  failedOpens: number
}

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

/** Eine Nachricht, die zu einem Terminal gehört. */
type TerminalMessage = Extract<PtyMessage, { id: number }>

/** So lange wartet `PtyHandle.tree` auf den Helfer. */
export const PROCESSES_LIMIT_MS = 2_000

/** Ein einzelner Zuhörer: `ptyHandle` meldet sich je Ereignis genau einmal an. */
function slot<T>() {
  let listener: ((value: T) => void) | undefined
  return {
    on(next: (value: T) => void): void {
      listener = next
    },
    emit(value: T): void {
      listener?.(value)
    }
  }
}

/** Der Prebuild im Repository, vom Ordner des Repositorys aus. */
const PREBUILD = ['native', 'job-object', 'prebuilds', 'win32-x64', 'job_object.node']

/**
 * Das Addon für das Job-Objekt (terminal/25): im Paket unter `resources/job-object/`
 * (`extraResources` in `electron-builder.yml`), sonst der Prebuild im Repository.
 * Der Ordner der App ist beim Entwickeln (`npm run dev`) das Repository, in den
 * Builds für E2E aber der Ordner des Einstiegs (`out-e2e/main`, Electron nimmt
 * den Ordner der Datei); darum auch zwei Ebenen darüber. Fehlt er überall, der
 * erste Pfad: Das Protokoll nennt ihn.
 */
export function jobObjectAddon(
  app: { packaged: boolean; bundled(...parts: string[]): string },
  exists: (path: string) => boolean = existsSync
): string {
  if (app.packaged) return join(process.resourcesPath, 'job-object', 'job_object.node')
  const candidates = [app.bundled(...PREBUILD), app.bundled('..', '..', ...PREBUILD)]
  return candidates.find(exists) ?? candidates[0]!
}

/** `addon`: der Pfad zum Addon des Job-Objekts (`jobObjectAddon`); ohne ihn laufen die Terminals wie vor terminal/25. */
export function windowsPty(log: Logger, addon?: string): PtyPort {
  let helper: Helper | undefined
  const restarts = helperRestarts()
  const pending = helperExits()
  const blocked: PtyExit = { kind: 'host-lost', restartBlocked: true }
  /** Offene Fragen nach Prozessen, nach ihrer Nummer. */
  const asked = new Map<number, (processes: readonly PtyProcess[] | undefined) => void>()
  let nextRequest = 0
  let stopping = false
  let nextId = 0
  /** Fehlt das mitgelieferte ConPTY, steht das einmal im Protokoll, nicht je Terminal. */
  let reportedMissingConpty = false

  /**
   * Fragt den Helfer nach den Prozessen im Job-Objekt eines Terminals
   * (`PtyHandle.tree`); `undefined`, wenn es geendet hat, sein Helfer
   * nicht mehr läuft oder keine Antwort binnen 2 s kommt.
   */
  function askProcesses(known: {
    id: number
    helper: Helper
    terminal: Terminal
  }): Promise<readonly PtyProcess[] | undefined> {
    if (known.terminal.exited || helper !== known.helper) return Promise.resolve(undefined)
    const request = ++nextRequest
    return new Promise((resolve) => {
      const limit = setTimeout(() => answer(undefined), PROCESSES_LIMIT_MS)
      function answer(processes: readonly PtyProcess[] | undefined): void {
        clearTimeout(limit)
        asked.delete(request)
        resolve(processes)
      }
      asked.set(request, answer)
      try {
        known.helper.child.postMessage({ kind: 'processes', id: known.id, request } satisfies PtyRequest)
      } catch {
        answer(undefined)
      }
    })
  }

  function hello(message: Extract<PtyMessage, { kind: 'hello' }>): void {
    log.info('ConPTY-Helfer gestartet', {
      nodePty: message.nodePty,
      conpty: message.conpty.present ? 'mitgeliefert' : 'eingebaut',
      ...(message.conpty.present ? {} : { missing: message.conpty.path }),
      jobObject: message.jobs.loaded ? 'geladen' : message.jobs.reason
    })
    // Ohne Job-Objekt lebt nach dem Beenden weiter, was sich von der Pseudokonsole gelöst hat (terminal/25).
    if (!message.jobs.loaded) log.error('Job-Objekt fehlt, Prozessbäume enden nicht ganz', message.jobs.detail)
  }

  function handleMessage(current: Helper, message: PtyMessage): void {
    if (helper !== current) return
    if (message.kind === 'hello') hello(message)
    else if (message.kind === 'fatal') {
      log.error('ConPTY-Helfer: Ausnahme', message.stack)
    } else if (message.kind === 'processes') {
      asked.get(message.request)?.(message.processes)
    } else if (message.kind === 'conpty-missing') {
      if (!reportedMissingConpty)
        log.error('Mitgeliefertes ConPTY fehlt, Terminals laufen mit dem eingebauten', message.path)
      reportedMissingConpty = true
    } else {
      const terminal = current.terminals.get(message.id)
      if (terminal) handleTerminalMessage(current, terminal, message)
    }
  }

  function handleTerminalMessage(current: Helper, terminal: Terminal, message: TerminalMessage): void {
    if (message.kind === 'started') {
      current.failedOpens = 0
      if (message.pid) terminal.rootPid = message.pid
      terminal.started()
    } else if (message.kind === 'contained' || message.kind === 'identified') {
      identify(terminal, message)
    } else if (message.kind === 'data') terminal.data(message.data)
    else if (message.kind === 'open-failed') openFailed(current, terminal, message.error, message.processEnd)
    else terminal.finish(observedExit(message))
  }

  function identify(terminal: Terminal, message: Extract<TerminalMessage, { kind: 'contained' | 'identified' }>) {
    if (
      !Number.isSafeInteger(message.pid) ||
      message.pid <= 0 ||
      message.pid > 0x7fffffff ||
      terminal.containedPid ||
      terminal.forget
    )
      return
    if (message.kind === 'contained') terminal.containedPid = message.pid
    else terminal.rootPid = message.pid
    if (message.stamp) terminal.forget = rememberTerminal(message.pid, message.stamp)
    terminal.report?.(message.pid)
  }

  /** Nur ein gültiger Exit des Helfers darf am Port als Prozessende zählen. */
  function observedExit(message: Extract<TerminalMessage, { kind: 'exit' }>): PtyExit {
    if (message.swallowed) {
      const counts = Object.entries(message.swallowed).map(([operation, count]) => `${operation} ${count}`)
      log.error('ConPTY-Helfer: verschluckte Fehler', counts.join(', '))
    }
    const { exitCode: code, signal, beforeOutput, killed } = message
    // Das Schließen der Leitung allein belegt kein Prozessende (terminal/72).
    if (code === undefined || !Number.isSafeInteger(code) || (signal !== undefined && !Number.isSafeInteger(signal))) {
      log.error('ConPTY-Helfer: Exit-Code fehlt', message.id)
      return { kind: 'host-lost' }
    }
    if (beforeOutput && !killed && code !== 0) log.error('Terminal-Start gescheitert', `Code ${code}`)
    return { kind: 'exited', code, ...(signal ? { signal } : {}), beforeOutput, killed }
  }

  /** Gehen zu viele Terminals in Folge nicht auf, startet der Helfer neu. */
  function openFailed(current: Helper, terminal: Terminal, error: string, processEnd?: 'never-started'): void {
    log.error('Terminal öffnen', error)
    terminal.finish({ kind: 'open-failed', error }, processEnd)
    if (++current.failedOpens >= FAILED_OPENS_BEFORE_RESTART) {
      log.error('ConPTY-Helfer wird neu gestartet', `${current.failedOpens} Terminals in Folge nicht geöffnet`)
      current.failedOpens = 0
      current.child.kill()
    }
  }

  /** Beendet jedes Terminal des Helfers mit `exit`, genau einmal. */
  function finishAll(current: Helper, exit: PtyExit, helperExited = false): number {
    const lost = [...current.terminals.values()]
    current.terminals.clear()
    for (const terminal of lost) {
      terminal.lost()
      if (helperExited && terminal.containedPid) {
        pending.observe(terminal.containedPid, (confirmed) =>
          terminal.finish(exit, confirmed ? 'root-exited' : undefined)
        )
      } else terminal.finish(exit)
    }
    return lost.length
  }

  function runningHelper(): Helper | { reason: 'blocked' } | { reason: 'fork'; error: unknown } {
    if (stopping || restarts.blocked) return { reason: 'blocked' }
    if (helper) return helper
    restarts.starting(Date.now())
    try {
      return startHelper()
    } catch (error) {
      restarts.lost(Date.now())
      return restarts.blocked ? { reason: 'blocked' } : { reason: 'fork', error }
    }
  }

  function warmUp(): void {
    const result = runningHelper()
    if ('reason' in result && result.reason === 'fork') log.error('ConPTY-Helfer starten', result.error)
  }

  function startHelper(): Helper {
    // stderr lesen: Stürzt der Helfer ab, steht das Ende davon im Protokoll. stdout
    // liest niemand; eine Leitung dafür könnte volllaufen und den Helfer anhalten.
    const child = utilityProcess.fork(helperPath, addon ? [addon] : [], {
      serviceName: 'Minimap ConPTY',
      stdio: ['ignore', 'ignore', 'pipe']
    })
    const startedAt = Date.now()
    const current: Helper = { child, terminals: new Map(), failedOpens: 0 }
    helper = current
    let stderr = ''
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-STDERR_TAIL)
    })
    child.on('message', (message: PtyMessage) => handleMessage(current, message))
    child.on('exit', (code) => {
      if (helper !== current) return
      helper = undefined
      const now = Date.now()
      restarts.lost(now)
      // Wer nach Prozessen fragt, bekommt keine Antwort mehr.
      for (const answer of [...asked.values()]) answer(undefined)
      if (now - startedAt >= RESTART_COOLDOWN_MS) warmUp()
      // Alle Terminals dieses Helfers enden. Die Sessions gehören Claude Code und laufen weiter.
      // Kein Herzschlag nötig: `utilityProcess` meldet sein Ende.
      const lost = finishAll(current, restarts.blocked ? blocked : { kind: 'host-lost' }, true)
      const tail = stderr.trim()
      log.error('ConPTY-Helfer unerwartet beendet', `Code ${code}, ${lost} Terminals${tail ? `, stderr: ${tail}` : ''}`)
    })
    return current
  }

  return {
    spawn(request) {
      const current = runningHelper()
      if ('reason' in current)
        return current.reason === 'blocked'
          ? unstartedPty(blocked, log, 'never-started')
          : openFailedPty(current.error, log, 'never-started')
      const { child, terminals } = current
      const id = ++nextId
      const data = slot<string>()
      const exits = slot<PtyExit>()
      let markStarted!: (running: boolean) => void
      const ready = new Promise<boolean>((resolve) => (markStarted = resolve))
      void timeOperation('terminal:conpty-start', () => ready)
      // Steht das Terminal nach 30 s nicht, hängt der Helfer: Er wird beendet, und
      // „Verbindung verloren“ greift für alle seine Terminals.
      const starting = setTimeout(() => {
        terminal.finish({ kind: 'start-timeout' })
        log.error('ConPTY-Helfer hängt', `Terminal stand nach ${START_LIMIT_MS / 1000} s nicht`)
        child.kill()
      }, START_LIMIT_MS)

      const terminal: Terminal = {
        exited: false,
        data: (text) => data.emit(text),
        started() {
          clearTimeout(starting)
          markStarted(true)
        },
        lost() {
          clearTimeout(starting)
          markStarted(false)
        },
        finish(exit, processEnd) {
          if (terminal.exited) return
          terminal.exited = true
          terminal.forget?.()
          terminals.delete(id)
          clearTimeout(starting)
          markStarted(false)
          if (processEnd) end(exit, processEnd)
          else exits.emit(exit)
        }
      }
      terminals.set(id, terminal)

      function send(message: PtyRequest): void {
        if (!terminal.exited && helper === current) child.postMessage(message)
      }

      let closed = false
      // Erst der Handle, dann der Start: So hört er schon, wenn der Start scheitert.
      const { handle, end } = ptyHandle(
        {
          write: (text) => send({ kind: 'write', id, data: text }),
          resize: (cols, rows) => send({ kind: 'resize', id, cols, rows }),
          pause: () => send({ kind: 'pause', id }),
          resume: () => send({ kind: 'resume', id }),
          onData: data.on,
          onExit: exits.on
        },
        {
          started: ready,
          pid: () => terminal.rootPid ?? terminal.containedPid,
          onPid(report) {
            terminal.report = report
          },
          kill(mode, manual) {
            if (!closed) {
              closed = true
              send({ kind: 'kill', id, ...(manual && { manual: true as const }) })
            }
            // Die zweite Stufe trifft den Prozess, nicht noch einmal die PTY (#983).
            if (mode === 'force') send({ kind: 'force', id })
          },
          // Was der Helfer meldet, sind schon die Fakten: Er kennt den Vorspann des ConPTY.
          exitOf: (exit) => exit,
          // Aus dem Job-Objekt des Terminals (terminal/25), nur Dateinamen; ohne Addon `undefined` (gilt als „läuft“, terminal/49).
          tree: () => askProcesses({ id, helper: current, terminal }),
          log
        }
      )

      try {
        // process.env ist ein spezielles Node-Objekt und nicht per IPC klonbar.
        send({
          kind: 'start',
          id,
          file: request.file,
          args: [...request.args],
          options: {
            name: 'xterm-256color',
            cols: request.cols,
            rows: request.rows,
            cwd: request.cwd,
            env: { ...request.env }
          }
        })
      } catch (error) {
        log.error('Terminal öffnen', error)
        terminal.finish({ kind: 'open-failed', error: String(error) })
      }
      return handle
    },
    /** Die App ruft das beim Start, damit das erste Terminal nicht auf den Helfer wartet. */
    warmUp,
    reconnect() {
      if (stopping || !restarts.blocked) return
      restarts.reset()
      warmUp()
    },
    waitsForExitsOnQuit: true,
    beginQuit() {
      stopping = true
    },
    /**
     * Beim Beenden der App, nachdem die Terminals geendet haben. Wer noch lebt,
     * endet hier mit `host-lost`, nicht erst mit dem Ende des Helfers. Der Helfer
     * startet nicht neu.
     */
    shutdown() {
      stopping = true
      pending.shutdown()
      for (const answer of [...asked.values()]) answer(undefined)
      if (helper) finishAll(helper, { kind: 'host-lost' })
      // utilityProcess.kill() kann das Ende unter Last um Sekunden verzögern.
      // Vorher nur die Jobs beenden lassen. KILL_ON_JOB_CLOSE bleibt der Rückhalt.
      try {
        helper?.child.postMessage({ kind: 'shutdown' } satisfies PtyRequest)
      } catch {
        // Die Leitung kann schon geschlossen sein.
      }
      helper?.child.kill()
      helper = undefined
    }
  }
}
