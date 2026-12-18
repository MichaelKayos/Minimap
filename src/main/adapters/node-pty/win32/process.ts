import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { spawn } from 'node-pty'
import { withSocketErrors } from './socket-errors'
import { bundledConpty } from './conpty'
import { OUTPUT_BATCH_MS } from '../../../../shared/terminal/terminal-output'
import { fatalExit, ptyHost, type PtyMessage, type PtyRequest } from './host'
import { loadProcessJobs } from './job-object'
import { readEnv } from '../../../../shared/env-catalog'

declare global {
  interface ImportMetaEnv {
    /** Nur im E2E-Bau gesetzt, auf `on` (tests/e2e/build/electron.vite.config.ts). */
    MINIMAP_E2E_SEAMS?: string | undefined
  }
}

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
  // Nur im E2E-Bau: Ein Fall prüft das fehlende ConPTY, ohne die Datei umzubenennen, die
  // parallele Läufe und andere Arbeitskopien mitbenutzen (reliability/15).
  const hiddenForTest =
    import.meta.env.MINIMAP_E2E_SEAMS === 'on' && readEnv(process.env).values.MINIMAP_E2E_HIDE_CONPTY
  // node-pty braucht beide Dateien: conpty.dll startet OpenConsole.exe daneben.
  const conpty = () => {
    const { dll, console } = bundledConpty(packageFile, process.arch)
    const missing = hiddenForTest ? console : [dll, console].find((file) => !existsSync(file))
    return { present: !missing, path: missing ?? dll }
  }
  const nodePty = String((require(packageFile) as { version?: unknown }).version)
  // Das Addon für das Job-Objekt (terminal/25); den Pfad gibt der Hauptprozess mit (`pty.ts`).
  // Fehlt es, laufen die Terminals wie vorher, und das Protokoll sagt es.
  const loaded = loadProcessJobs(process.argv[2], (path) => require(path))
  const jobs = 'jobs' in loaded ? ({ loaded: true } as const) : { loaded: false as const, ...loaded }
  port.postMessage({ kind: 'hello', nodePty, conpty: conpty(), jobs } satisfies PtyMessage)
  const host = ptyHost({
    send: (message: PtyMessage) => port.postMessage(message),
    // Viel Ausgabe auf einmal kommt als wenige Nachrichten (Feinschliff 08).
    batchMs: OUTPUT_BATCH_MS,
    spawn(file, args, options) {
      return withSocketErrors(spawn(file, args, options))
    },
    conpty,
    ...('jobs' in loaded && { jobs: loaded.jobs }),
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
