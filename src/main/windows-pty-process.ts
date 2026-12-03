import { spawn, type IPtyForkOptions } from 'node-pty'

export type PtyRequest =
  | { kind: 'start'; file: string; args: string[] | string; options: IPtyForkOptions }
  | { kind: 'write'; data: string }
  | { kind: 'resize'; cols: number; rows: number }
  | { kind: 'kill' }

export type PtyMessage =
  | { kind: 'started' }
  | { kind: 'data'; data: string }
  | { kind: 'exit'; exitCode: number; signal?: number }

const port = process.parentPort
port?.once('message', ({ data }: { data: PtyRequest }) => {
  if (data.kind !== 'start') return
  const send = (message: PtyMessage): void => port.postMessage(message)
  try {
    const pty = spawn(data.file, data.args, data.options)
    pty.onData((data) => send({ kind: 'data', data }))
    pty.onExit((exit) => send({ kind: 'exit', ...exit }))
    port.on('message', ({ data }: { data: PtyRequest }) => {
      try {
        if (data.kind === 'write') pty.write(data.data)
        if (data.kind === 'resize') pty.resize(data.cols, data.rows)
        if (data.kind === 'kill') pty.kill()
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
