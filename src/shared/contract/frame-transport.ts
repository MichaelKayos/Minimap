/**
 * Die Clientseite der Rahmen (architecture/114, ADR 0024): ein `Transport`
 * über einen geordneten Strom (`./frames`), ohne Node und Electron, etwa im
 * Erweiterungs-Host über einen MessagePort (architecture/115). Er hält die
 * Zusagen am Typ `Transport` (`./client`) und besteht dieselbe
 * Konformitätssuite wie der Transport von Electron.
 *
 * Erst `hello`, dann wartet `connectFrames` auf das `welcome`: Der Transport
 * steht erst danach, weil `boot` aus dem `welcome` kommt. Die Reihenfolge hält
 * der Strom selbst: `on` meldet synchron an, `invoke` und `send` gehen in der
 * Reihenfolge der Aufrufe hinaus, Ereignisse und Antworten kommen in der des Kerns an.
 */
import * as v from 'valibot'
import type { ConnectionId } from '../brands'
import type { Refused } from '../file-problem'
import { ipcError, remoteFailure } from '../failure'
import { messages } from '../i18n/current'
import type { Transport } from './client'
import { PROTOCOL, serverFrameSchema, type CloseReason, type FrameStream } from './frames'

/** Was der Client im `hello` nennt. */
interface FrameHello {
  /** Muss dem Build des Kerns gleichen, sonst `build-mismatch`. */
  readonly build: string
  readonly token?: string
}

/** Eine begrüßte Verbindung: der Transport für `createApi` und die Kennung, die der Kern vergeben hat. */
interface FrameSession {
  readonly transport: Transport
  readonly connection: ConnectionId
  /** Schließt die Verbindung; offene Anfragen lehnen mit `unexpected` ab. */
  close(): void
  /** Erfüllt, sobald die Verbindung endet, mit dem Grund; nach `slow-consumer` liest der Client über `events.since` nach. */
  readonly closed: Promise<CloseReason>
}

/** Die Verbindung steht, oder der Grund, warum sie vor dem `welcome` endete. */
export type FrameConnectResult = FrameSession | Refused<CloseReason>

/** Ein Rahmen des Kerns, wie das Schema ihn liest (die Kennung als Marke). */
type Received = v.InferOutput<typeof serverFrameSchema>
type Welcome = Extract<Received, { type: 'welcome' }>

interface Pending {
  resolve(output: unknown): void
  reject(error: Error): void
}

/** Die Ablehnung in der Form, die `Transport` zusagt: markiert, ohne Vorsatz. */
const rejection = (error: string): Error => (remoteFailure(error) ? new Error(error) : ipcError(error))

/** Der Teil nach dem `welcome`: Anfragen nach Nummer, Empfänger je Kanal. */
function session(stream: FrameStream<unknown>, welcome: Welcome) {
  const pending = new Map<number, Pending>()
  const listeners = new Map<string, Set<(value: unknown) => void>>()
  let next = 0
  let closed = false
  let ended: (reason: CloseReason) => void = () => {}
  const endedWith = new Promise<CloseReason>((resolve) => (ended = resolve))
  const closedError = (): Error => ipcError(new Error(messages().failures.router.connectionClosed))

  function end(reason: CloseReason): void {
    if (closed) return
    closed = true
    ended(reason)
    const open = [...pending.values()]
    pending.clear()
    for (const request of open) request.reject(closedError())
  }

  function receive(frame: Exclude<Received, Welcome>): void {
    if (frame.type === 'evt') {
      for (const listener of listeners.get(frame.channel) ?? []) listener(frame.value)
      return
    }
    const request = pending.get(frame.id)
    pending.delete(frame.id)
    if (frame.type === 'res') request?.resolve(frame.output)
    else request?.reject(rejection(frame.error))
  }

  const transport: Transport = {
    invoke(channel, input) {
      if (closed) return Promise.reject(closedError())
      const id = next++
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        stream.post({ type: 'req', id, channel, input })
      })
    },
    send(channel, input) {
      if (!closed) stream.post({ type: 'msg', channel, input })
    },
    on(channel, listener) {
      const known = listeners.get(channel) ?? new Set()
      known.add(listener)
      listeners.set(channel, known)
    },
    boot: welcome.boot
  }
  const result: FrameSession = {
    transport,
    connection: welcome.connection,
    close() {
      stream.close('closed')
      end('closed')
    },
    closed: endedWith
  }
  return { result, receive, end }
}

/** Verbindet über `stream`: `hello`, dann das `welcome` des Kerns oder der Grund, warum er schloss. */
export function connectFrames(stream: FrameStream<unknown>, hello: FrameHello): Promise<FrameConnectResult> {
  return new Promise((resolve) => {
    let live: ReturnType<typeof session> | undefined
    const fail = (reason: CloseReason): void => {
      stream.close(reason)
      if (live) live.end(reason)
      else resolve({ reason })
    }
    stream.receive({
      frame(value) {
        const parsed = v.safeParse(serverFrameSchema, value)
        if (!parsed.success) return fail('invalid-frame')
        const frame = parsed.output
        if (live) return frame.type === 'welcome' ? fail('invalid-frame') : live.receive(frame)
        if (frame.type !== 'welcome') return fail('invalid-frame')
        live = session(stream, frame)
        resolve(live.result)
      },
      closed(reason) {
        if (live) live.end(reason)
        else resolve({ reason })
      }
    })
    stream.post({
      type: 'hello',
      protocol: PROTOCOL,
      build: hello.build,
      ...(hello.token === undefined ? {} : { token: hello.token })
    })
  })
}
