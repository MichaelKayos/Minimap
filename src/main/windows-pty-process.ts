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
  const host = ptyHost({
    send: (message: PtyMessage) => port.postMessage(message),
    spawn: (file, args, options) => spawn(file, args, options),
    conpty() {
      const path = bundledConptyDll(createRequire(import.meta.url).resolve('node-pty/package.json'), process.arch)
      return { present: existsSync(path), path }
    },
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
