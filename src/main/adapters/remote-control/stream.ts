import type { ServerResponse } from 'node:http'
import type { RemoteChat } from '../../ports/remote-control'

/** Wer den Strom lesen darf und wie der Server erfährt, dass sich das geändert hat. */
interface Access {
  allowed(): boolean
  onChange(listener: () => void): () => void
}

/** Nur die Änderung melden. Die Daten holt die Seite danach mit erneuter Berechtigungsprüfung. */
export function stream(response: ServerResponse, chat: RemoteChat, id: string, { allowed, onChange }: Access) {
  response.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  const open = () => chat.current() && allowed()
  function send(change: boolean) {
    if (!open()) {
      response.end()
      return
    }
    if (!response.writableNeedDrain) response.write(change ? 'data: changed\n\n' : ': heartbeat\n\n')
  }
  const subscription = chat.watch(id, () => {
    timer ??= setTimeout(() => {
      timer = undefined
      send(true)
    }, 120)
  })
  const heartbeat = setInterval(() => send(false), 5000)
  // Entzug und Entfernen beenden den Strom sofort, nicht erst beim nächsten Takt.
  const forget = onChange(() => {
    if (!open()) response.end()
  })
  response.once('close', () => {
    forget()
    clearInterval(heartbeat)
    clearTimeout(timer)
    subscription.dispose()
  })
  send(true)
}
