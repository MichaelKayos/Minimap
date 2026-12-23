/**
 * Die Serverseite der Rahmen (architecture/114, ADR 0024): liest den Strom
 * jeder Verbindung, die ein `ConnectionIpc` anmeldet, und gibt Anfragen und
 * Nachrichten an den Router (`Router.serve` in `./router`).
 *
 * - Erst ein passendes `hello` (Fassung `PROTOCOL`, `build` gleich dem Kern),
 *   dann `welcome` mit der Kennung, die der Kern vergibt. Vorher läuft nichts.
 * - Ein Rahmen, der nicht passt, schließt die Verbindung mit einem Grund aus
 *   `CloseReason`; schließt sie, endet ihr Bereich (`endScopeOf`).
 * - Die Reihenfolge hält der Strom: Anfragen und Nachrichten laufen in der
 *   Reihenfolge des Eingangs an, Ereignisse (`Connection.send`) und Antworten
 *   gehen hinaus, sobald sie entstehen. Kein Puffer je Art, sonst bräche die
 *   Zusage „ein Ereignis vor der Antwort kommt vor der Antwort“ (`client.ts`).
 */
import * as v from 'valibot'
import { clientFrameSchema, PROTOCOL, type Boot, type CloseReason } from '../../shared/contract/frames'
import { ipcError } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import { streamConnectionId, type Connection } from '../ports/connection'
import type { ConnectionIpc, OpenedStream } from '../ports/connection-ipc'
import type { Disposable } from '../ports/disposable'

/** Was der Router dem Strom anbietet: die geprüften Wege zu den Handlern. */
interface Dispatch {
  /** Die Antwort als `Promise` (abgelehnt mit dem markierten Fehler); `undefined` ohne Handler für den Kanal. */
  request(channel: string, sender: Connection, input: unknown): Promise<unknown> | undefined
  /** `false` ohne Handler für den Kanal. */
  message(channel: string, sender: Connection, input: unknown): boolean
}

/** Was der Zusammenbau dem Server mitgibt. */
export interface FrameServerOptions {
  /** Der Build des Kerns; ein `hello` mit einem anderen wird abgelehnt. */
  readonly build: string
  /** Was der Client mit `welcome` bekommt, wie `Transport.boot`. */
  readonly boot: Boot
  /** Die Bereiche der Verbindungen (`page/connection-scope.ts`): Schließt eine, endet ihr Bereich. */
  readonly scopes: { endScopeOf(connection: Pick<Connection, 'id'>): void }
  /** Eine Verbindung hat ihr `welcome` bekommen. */
  readonly opened?: (connection: Connection) => void
}

type Log = (operation: string, error: unknown) => void

/** Meldet sich bei `ipc` an; der Abbau schließt jede offene Verbindung (`closed`) und nimmt keine neue mehr an. */
export function serveFrames(ipc: ConnectionIpc, dispatch: Dispatch, options: FrameServerOptions, log: Log): Disposable {
  const open = new Set<() => void>()
  let counter = 0
  const registration = ipc.onConnection((stream) => {
    const shut = attach(
      stream,
      dispatch,
      options,
      log,
      () => ++counter,
      () => open.delete(shut)
    )
    open.add(shut)
  })
  return {
    dispose() {
      registration.dispose()
      for (const shut of [...open]) shut()
    }
  }
}

/** Liest einen Strom; zurück kommt, wie man ihn schließt. */
function attach(
  stream: OpenedStream,
  dispatch: Dispatch,
  options: FrameServerOptions,
  log: Log,
  next: () => number,
  forget: () => void
): () => void {
  let connection: Connection | undefined
  let closed = false
  const operation = `Verbindung ${stream.kind}`

  function finish(): void {
    if (closed) return
    closed = true
    forget()
    if (connection) options.scopes.endScopeOf(connection)
  }

  function shut(reason: CloseReason): void {
    if (closed) return
    // Nur der Grund, nie der Rahmen: Er kann Inhalt sein.
    if (reason !== 'closed') log(operation, new Error(reason))
    stream.close(reason)
    finish()
  }

  function greet(hello: { protocol: number; build: string }): void {
    if (hello.protocol !== PROTOCOL) return shut('protocol-mismatch')
    if (hello.build !== options.build) return shut('build-mismatch')
    const base = {
      kind: stream.kind,
      send: (channel: string, value: unknown) => {
        if (!closed) stream.post({ type: 'evt', channel, value })
      },
      isClosed: () => closed
    }
    // Die Verbindung der Kern-Erweiterungen wird nie getrennt (erweiterungen/19); jede andere kann es.
    const opened: Connection = stream.core
      ? { ...base, id: streamConnectionId('core', next()), core: true }
      : { ...base, id: streamConnectionId(stream.kind, next()), disconnect: shut }
    connection = opened
    stream.post({ type: 'welcome', connection: opened.id, boot: options.boot })
    options.opened?.(opened)
  }

  function answer(sender: Connection, id: number, channel: string, input: unknown): void {
    const post = (frame: { type: 'res'; id: number; output: unknown } | { type: 'err'; id: number; error: string }) => {
      if (!closed) stream.post(frame)
    }
    const pending = dispatch.request(channel, sender, input)
    if (!pending) {
      const unknown = new Error(messages().failures.router.unknownChannel(channel))
      log(operation, unknown)
      return post({ type: 'err', id, error: ipcError(unknown).message })
    }
    pending.then(
      (output) => post({ type: 'res', id, output }),
      // Der Router lehnt mit dem markierten Fehler ab; nur die Prüfung des Ergebnisses in Vitest nicht.
      (error: unknown) => post({ type: 'err', id, error: error instanceof Error ? error.message : String(error) })
    )
  }

  stream.receive({
    frame(value) {
      if (closed) return
      const parsed = v.safeParse(clientFrameSchema, value)
      if (!parsed.success) return shut('invalid-frame')
      const frame = parsed.output
      if (!connection) return frame.type === 'hello' ? greet(frame) : shut('hello-missing')
      switch (frame.type) {
        case 'hello':
          return shut('invalid-frame')
        case 'req':
          return answer(connection, frame.id, frame.channel, frame.input)
        case 'msg':
          if (!dispatch.message(frame.channel, connection, frame.input)) {
            log(operation, new Error(messages().failures.router.unknownChannel(frame.channel)))
          }
      }
    },
    closed: finish
  })
  return () => shut('closed')
}
