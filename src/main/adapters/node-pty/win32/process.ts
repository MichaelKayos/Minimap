import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { spawn } from 'node-pty'
import { bundledConpty } from './conpty'
import { OUTPUT_BATCH_MS } from '../../../../shared/terminal/terminal-output'
import { fatalExit, ptyHost, type PtyMessage, type PtyRequest } from './host'

/**
 * Der Helfer für alle Terminals unter Windows (`pty.ts`). Er läuft ab
 * dem Start der App. node-pty ist nicht für mehrere Threads gebaut; ein eigener
 * Prozess ist der erprobte Weg (VS Code: `ptyHostMain.ts`).
 */
const port = process.parentPort
if (port) {
  // Was den Helfer beendet, steht mit Stack im Protokoll des Hauptprozesses.
  process.on('uncaughtException', (error) =>
    fatalExit(error, {
      post: (message) => port.postMessage(message),
      writeStderr: (text) => process.stderr.write(text),
      exit: (code) => process.exit(code),
      defer: (run) => setImmediate(run)
    })
  )
  const require = createRequire(import.meta.url)
  const packageFile = require.resolve('node-pty/package.json')
  // node-pty braucht beide Dateien: conpty.dll startet OpenConsole.exe daneben.
  const conpty = () => {
    const { dll, console } = bundledConpty(packageFile, process.arch)
    const missing = [dll, console].find((file) => !existsSync(file))
    return { present: !missing, path: missing ?? dll }
  }
  const nodePty = String((require(packageFile) as { version?: unknown }).version)
  port.postMessage({ kind: 'hello', nodePty, conpty: conpty() } satisfies PtyMessage)
  const host = ptyHost({
    send: (message: PtyMessage) => port.postMessage(message),
    // Viel Ausgabe auf einmal kommt als wenige Nachrichten (Feinschliff 08).
    batchMs: OUTPUT_BATCH_MS,
    spawn(file, args, options) {
      const pty = spawn(file, args, options)
      // `on('error')` fehlt in den Typen von node-pty, die Klasse hat es (`Terminal.prototype.on`).
      const events = pty as unknown as { on(event: 'error', listener: (error: Error) => void): void }
      return Object.assign(pty, { onError: (listener: (error: Error) => void) => events.on('error', listener) })
    },
    conpty,
    killProcess(pid) {
      try {
        process.kill(pid)
      } catch {
        // Schon beendet.
      }
    }
  })
  port.on('message', ({ data }: { data: PtyRequest }) => host.handle(data))
}
