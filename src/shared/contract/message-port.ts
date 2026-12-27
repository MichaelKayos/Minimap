/**
 * Rahmen über einen MessagePort (architecture/115, ADR 0024): beide Seiten der
 * Verbindung zum Erweiterungs-Host, der Kern (`adapters/electron/extension-host-port.ts`)
 * und der Host-Prozess (`src/extension-host/connect.ts`), lesen und schreiben
 * den Port hierüber. Ohne Node und Electron: Der Port ist nur die Form, die
 * Electron im Haupt- und im Hilfsprozess gibt (`MessagePortMain`).
 *
 * Ein MessagePort trägt beim Schließen keinen Grund. Darum geht jeder Rahmen
 * als `{ frame }` hinüber und der Grund als letzte Nachricht `{ close }`,
 * getrennt von den Rahmen; schließt der Port ohne sie (die Gegenseite ist
 * weg), endet der Strom mit `closed`.
 */
import * as v from 'valibot'
import { isRecord } from '../util/as-object'
import { CLOSE_REASONS, type FrameReceiver, type FrameStream } from './frames'

/** Ein MessagePort in der Form von Electron (`MessagePortMain`): Nachrichten kommen als `{ data }`, erst nach `start`. */
export interface MessagePortLike {
  postMessage(message: unknown): void
  on(event: 'message', listener: (event: { data: unknown }) => void): unknown
  on(event: 'close', listener: () => void): unknown
  start(): void
  close(): void
}

/** Die letzte Nachricht einer Seite, die schließt: der Grund. */
const closeSchema = v.object({ close: v.picklist(CLOSE_REASONS) })

/**
 * Was der Kern dem Host mit seiner Seite des Kanalpaars schickt: den Build,
 * den der Host im `hello` nennt. Der Host kommt aus demselben Bündel wie der
 * Kern; eine eigene Build-Kennung beider Seiten gibt es noch nicht (architecture/114).
 */
export const hostHandoverSchema = v.object({ build: v.pipe(v.string(), v.maxLength(200)) })
export type HostHandover = v.InferOutput<typeof hostHandoverSchema>

/** Eine Seite eines MessagePorts als Strom von Rahmen. */
export function portStream(port: MessagePortLike): FrameStream<unknown> {
  let closed = false
  let receiver: FrameReceiver | undefined
  /** Der Grund, sobald der Strom endete; kam das vor `receive`, erfährt es der Empfänger beim Anmelden. */
  let ended: Parameters<FrameReceiver['closed']>[0] | undefined

  function end(reason: Parameters<FrameReceiver['closed']>[0]): void {
    if (ended) return
    ended = reason
    closed = true
    receiver?.closed(reason)
  }
  // Schon vor `receive`: Ein Port, der früh zugeht, soll nicht verloren gehen.
  port.on('close', () => end('closed'))

  return {
    post(frame) {
      if (!closed) port.postMessage({ frame })
    },
    receive(next) {
      receiver = next
      port.on('message', ({ data }) => {
        if (ended) return
        const last = v.safeParse(closeSchema, data)
        if (last.success) {
          end(last.output.close)
          port.close()
          return
        }
        // Was keine Hülle hat, geht roh weiter: Der Empfänger prüft es und schließt mit `invalid-frame`.
        next.frame(isRecord(data) && 'frame' in data ? data['frame'] : data)
      })
      if (ended) return next.closed(ended)
      port.start()
    },
    close(reason) {
      if (closed) return
      closed = true
      port.postMessage({ close: reason })
      // Erst das eigene Ende, dann der Port: Sein `close` meldet sonst `closed` statt des Grundes.
      end(reason)
      port.close()
    }
  }
}
