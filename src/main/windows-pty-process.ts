import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { spawn } from 'node-pty'
import { bundledConptyDll } from './windows-pty-conpty'
import { ptyHost, type PtyMessage, type PtyRequest } from './windows-pty-host'

export type { PtyMessage, PtyRequest } from './windows-pty-host'

/**
 * Der Helfer für alle Terminals unter Windows (`windows-pty.ts`). Er läuft ab
 * dem Start der App. node-pty ist nicht für mehrere Threads gebaut; ein eigener
 * Prozess ist der erprobte Weg (VS Code: `ptyHostMain.ts`).
 */
const port = process.parentPort
if (port) {
  const require = createRequire(import.meta.url)
  const packageFile = require.resolve('node-pty/package.json')
  const conpty = () => {
    const path = bundledConptyDll(packageFile, process.arch)
    return { present: existsSync(path), path }
  }
  const nodePty = String((require(packageFile) as { version?: unknown }).version)
  port.postMessage({ kind: 'hello', nodePty, conpty: conpty() } satisfies PtyMessage)
  const host = ptyHost({
    send: (message: PtyMessage) => port.postMessage(message),
    spawn: (file, args, options) => spawn(file, args, options),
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
