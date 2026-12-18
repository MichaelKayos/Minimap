/**
 * Ersatz für den Port `ConnectionIpc` (architecture/114): Verbindungen im
 * Speicher, ohne Prozess. `open` öffnet eine und gibt das Ende des Clients
 * zurück, roh (ein Test schickt damit auch Rahmen, die nicht passen). Jeder
 * Rahmen geht als Kopie (`structuredClone`, wie über einen MessagePort) und
 * nach einem Mikrotask hinüber, in der Reihenfolge von `post`; das Schließen
 * kommt nach allen Rahmen davor. Besteht die Konformitätssuite der Serverseite
 * (`tests/connection-ipc/conformance.ts`).
 */
import type { CloseReason, FrameReceiver, FrameStream } from '@src/shared/contract/frames'
import type { ConnectionIpc, OpenedStream } from '@src/main/ports/connection-ipc'
import type { ConnectionKind } from '@src/main/ports/connection'

/** Eine Seite: hört, was die andere schickt; vor `receive` wartet es in einer Schlange. */
interface End extends FrameStream<unknown> {
  deliver(event: { frame: unknown } | { reason: CloseReason }): void
}

function end(): End & { peer?: End } {
  let receiver: FrameReceiver | undefined
  let closed = false
  let ended = false
  const waiting: Array<{ frame: unknown } | { reason: CloseReason }> = []
  const hand = (event: { frame: unknown } | { reason: CloseReason }, to: FrameReceiver): void => {
    if (ended) return
    if ('frame' in event) return to.frame(event.frame)
    ended = true
    to.closed(event.reason)
  }
  const self: End & { peer?: End } = {
    post(frame) {
      if (closed) return
      const copy: unknown = structuredClone(frame)
      queueMicrotask(() => self.peer?.deliver({ frame: copy }))
    },
    receive(next) {
      receiver = next
      for (const event of waiting.splice(0)) hand(event, next)
    },
    close(reason) {
      if (closed) return
      closed = true
      queueMicrotask(() => self.peer?.deliver({ reason }))
    },
    deliver(event) {
      // Die Gegenseite hat geschlossen: Von hier geht auch nichts mehr hinaus.
      if ('reason' in event) closed = true
      if (receiver) hand(event, receiver)
      else waiting.push(event)
    }
  }
  return self
}

/** Zwei verbundene Seiten eines Stroms. */
export function framePair(): [FrameStream<unknown>, FrameStream<unknown>] {
  const a = end()
  const b = end()
  a.peer = b
  b.peer = a
  return [a, b]
}

export interface FakeConnectionIpc {
  readonly ipc: ConnectionIpc
  /** Öffnet eine Verbindung der Art des Ersatzes; zurück kommt das Ende des Clients. */
  open(): FrameStream<unknown>
}

export function fakeConnectionIpc(kind: Exclude<ConnectionKind, 'window'> = 'extension-host'): FakeConnectionIpc {
  const listeners = new Set<(stream: OpenedStream) => void>()
  return {
    ipc: {
      onConnection(listener) {
        listeners.add(listener)
        return { dispose: () => void listeners.delete(listener) }
      }
    },
    open() {
      const [client, server] = framePair()
      const opened: OpenedStream = { kind, post: server.post, receive: server.receive, close: server.close }
      for (const listener of listeners) listener(opened)
      return client
    }
  }
}
