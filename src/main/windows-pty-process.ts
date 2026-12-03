import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { spawn, type IPtyForkOptions } from 'node-pty'
import { bundledConptyDll } from './windows-pty-conpty'
import { da1Responder } from './windows-pty-da1'

export type PtyRequest =
  | { kind: 'start'; file: string; args: string[] | string; options: IPtyForkOptions }
  | { kind: 'write'; data: string }
  | { kind: 'resize'; cols: number; rows: number }
  | { kind: 'kill' }

export type PtyMessage =
  | { kind: 'started' }
  | { kind: 'data'; data: string }
  | { kind: 'exit'; exitCode: number; signal?: number }
  /** Das mitgelieferte ConPTY fehlt. Das Terminal läuft mit dem eingebauten. */
  | { kind: 'conpty-missing'; path: string }

/** Ob das mitgelieferte ConPTY da ist. Fehlt es, scheitert `useConptyDll` beim Start. */
function bundledConpty(): { present: boolean; path: string } {
  const path = bundledConptyDll(createRequire(import.meta.url).resolve('node-pty/package.json'), process.arch)
  return { present: existsSync(path), path }
}

const port = process.parentPort
port?.once('message', ({ data }: { data: PtyRequest }) => {
  if (data.kind !== 'start') return
  const send = (message: PtyMessage): void => port.postMessage(message)
  try {
    const conpty = bundledConpty()
    if (!conpty.present) send({ kind: 'conpty-missing', path: conpty.path })
    // Das eingebaute ConPTY sortiert Ausgabe um, verschluckt Abfragen und
    // zeichnet bei jeder Größenänderung alles neu. VS Code nimmt auch das mitgelieferte.
    const pty = spawn(data.file, data.args, { ...data.options, useConptyDll: conpty.present })
    const da1 = da1Responder((answer) => pty.write(answer))
    let killed = false
    pty.onData((data) => {
      da1.output(data)
      send({ kind: 'data', data })
    })
    pty.onExit((exit) => send({ kind: 'exit', ...exit }))
    port.on('message', ({ data }: { data: PtyRequest }) => {
      try {
        if (data.kind === 'write') {
          const input = da1.input(data.data)
          if (input) pty.write(input)
        }
        if (data.kind === 'resize') pty.resize(data.cols, data.rows)
        // Ein zweites kill lässt node-pty mit dem mitgelieferten ConPTY abstürzen (#983).
        if (data.kind === 'kill' && !killed) {
          killed = true
          pty.kill()
        }
      } catch {
        // Der Prozess kann zwischen Nachricht und Verarbeitung beendet worden sein.
      }
    })
    send({ kind: 'started' })
  } catch (error) {
    send({ kind: 'data', data: `Öffnen nicht möglich: ${String(error)}\r\n` })
    send({ kind: 'exit', exitCode: 1 })
  }
})
