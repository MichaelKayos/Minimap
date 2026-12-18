/** Eine Seite eines `MessagePort` von Node als Strom von Rahmen, roh ohne Hülle; schließt der Port, endet der Strom. */
import type { MessagePort } from 'node:worker_threads'
import type { FrameStream } from '../../src/shared/contract/frames'

export function streamOf(port: MessagePort): FrameStream<unknown> {
  let closed = false
  return {
    post: (frame) => {
      if (!closed) port.postMessage(frame)
    },
    receive: (receiver) => {
      port.on('message', (value: unknown) => receiver.frame(value))
      port.once('close', () => receiver.closed('closed'))
    },
    close: () => {
      closed = true
      port.close()
    }
  }
}
