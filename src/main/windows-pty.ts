import { EventEmitter } from 'node:events'
import { utilityProcess } from 'electron'
import { logError } from './logger'
import { timeOperation } from './performance'
import type { TerminalSpawner } from './terminals'
import helperPath from './windows-pty-process?modulePath'
import type { PtyMessage, PtyRequest } from './windows-pty-process'

/** Fehlt das mitgelieferte ConPTY, steht das einmal im Protokoll, nicht je Terminal. */
let reportedMissingConpty = false

/** ConPTY lädt native Bibliotheken. Der Start läuft in einem eigenen Prozess. */
export const spawnWindowsPty: TerminalSpawner = (file, args, options) => {
  const child = utilityProcess.fork(helperPath, [], { serviceName: 'Minimap ConPTY' })
  const events = new EventEmitter()
  let exited = false
  let started = false
  let killed = false
  let markStarted!: () => void
  const ready = new Promise<void>((resolve) => (markStarted = resolve))
  void timeOperation('terminal:conpty-start', () => ready)
  const starting = setTimeout(() => {
    events.emit('data', 'Zeitlimit beim Verbinden des Terminals überschritten.\r\n')
    child.kill()
  }, 30_000)

  function finish(exit: { exitCode: number; signal?: number }): void {
    if (exited) return
    exited = true
    clearTimeout(starting)
    markStarted()
    events.emit('exit', exit)
  }

  function send(request: PtyRequest): void {
    if (!exited) child.postMessage(request)
  }

  function subscribe<T>(name: string, listener: (event: T) => void) {
    events.on(name, listener)
    return { dispose: () => { events.off(name, listener) } }
  }

  child.on('message', (message: PtyMessage) => {
    if (message.kind === 'started') {
      started = true
      clearTimeout(starting)
      markStarted()
    } else if (message.kind === 'data') events.emit('data', message.data)
    else if (message.kind === 'conpty-missing') {
      if (!reportedMissingConpty) logError('Mitgeliefertes ConPTY fehlt, Terminals laufen mit dem eingebauten', message.path)
      reportedMissingConpty = true
    }
    else {
      finish(message)
      // Die Ausgabe inklusive Exit-Meldung ist angekommen. Der Helfer kann enden.
      child.kill()
    }
  })
  child.on('exit', (code) => {
    if (!started && !exited) {
      events.emit('data', 'Öffnen nicht möglich: Der ConPTY-Helfer wurde beendet.\r\n')
    }
    finish({ exitCode: started ? code : code || 1 })
  })
  try {
    // process.env ist ein spezielles Node-Objekt und nicht per IPC klonbar.
    send({ kind: 'start', file, args, options: { ...options, ...(options.env === undefined ? {} : { env: { ...options.env } }) } })
  } catch (error) {
    clearTimeout(starting)
    markStarted()
    child.kill()
    throw error
  }

  return {
    ready,
    write: (data) => send({ kind: 'write', data }),
    resize: (cols, rows) => send({ kind: 'resize', cols, rows }),
    kill() {
      // Die zweite Stufe beim Beenden trifft den Helfer, nicht noch einmal die PTY:
      // Ein zweites kill lässt node-pty mit dem mitgelieferten ConPTY abstürzen (#983).
      if (killed) child.kill()
      else send({ kind: 'kill' })
      killed = true
    },
    onData: (listener) => subscribe('data', listener),
    onExit: (listener) => subscribe('exit', listener)
  }
}
