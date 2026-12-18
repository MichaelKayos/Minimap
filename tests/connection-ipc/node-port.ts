/**
 * Ein `MessagePort` von Node in der Form von Electron (`MessagePortMain`,
 * `MessagePortLike` aus `src/shared/contract/message-port.ts`): Nachrichten
 * kommen als `{ data }`. Stellvertreter für `MessageChannelMain` in Unit-Tests
 * (architecture/115), weil es Electron dort nicht gibt. `raw` ist der Port von
 * Node, für eine Übergabe an einen Worker.
 */
import { MessageChannel, type MessagePort } from 'node:worker_threads'
import type { MessagePortLike } from '@src/shared/contract/message-port'

export interface NodePortMain extends MessagePortLike {
  readonly raw: MessagePort
}

export function portMain(raw: MessagePort): NodePortMain {
  const on = (event: 'message' | 'close', listener: (event: { data: unknown }) => void): void => {
    if (event === 'message') raw.on('message', (data: unknown) => listener({ data }))
    else raw.on('close', () => listener({ data: undefined }))
  }
  return {
    raw,
    postMessage: (message) => raw.postMessage(message),
    on: on as MessagePortLike['on'],
    start: () => raw.start(),
    close: () => raw.close()
  }
}

/** Ein Kanalpaar wie `new MessageChannelMain()`. */
export function channelMain(): { port1: NodePortMain; port2: NodePortMain } {
  const { port1, port2 } = new MessageChannel()
  return { port1: portMain(port1), port2: portMain(port2) }
}
