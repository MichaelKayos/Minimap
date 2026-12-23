import type { ServerResponse } from 'node:http'
import type { RemoteChat } from '../../ports/remote-control'

/** Nur die Änderung melden. Die Daten holt die Seite danach mit erneuter Berechtigungsprüfung. */
export function stream(response: ServerResponse, chat: RemoteChat, id: string, allowed: () => boolean) {
  response.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  function send(change: boolean) {
    if (!chat.current() || !allowed()) {
      response.end()
      return
    }
    if (!response.writableNeedDrain) response.write(change ? 'data: changed\n\n' : ': heartbeat\n\n')
  }
  const subscription = chat.watch?.(id, () => {
    timer ??= setTimeout(() => {
      timer = undefined
      send(true)
    }, 120)
  })
  const heartbeat = setInterval(() => send(false), 5000)
  response.once('close', () => {
    clearInterval(heartbeat)
    clearTimeout(timer)
    subscription?.dispose()
  })
  send(true)
}
