/**
 * Ordnet Ereignisse eines Kanals der Session zu. So bekommt bei vielen offenen
 * Terminals nur das eine das Ereignis, für das es gedacht ist, und je Kanal gibt
 * es nur einen Abonnenten.
 */
import type { Listen } from './client'

/** Pro Session gibt es in einem Fenster genau ein Terminal, also einen Empfänger. */
export function bySession<T extends { sessionId: string }>(
  listen: Listen,
  channel: string
): (sessionId: string, listener: (value: T) => void) => () => void {
  const listeners = new Map<string, (value: T) => void>()
  let listening = false
  return (sessionId, listener) => {
    if (!listening) {
      listening = true
      // Der Wert kommt vom Hauptprozess nach dem Vertrag.
      listen(channel, (value) => {
        const typed = value as T
        listeners.get(typed.sessionId)?.(typed)
      })
    }
    const handler = (value: T): void => listener(value)
    listeners.set(sessionId, handler)
    return () => {
      // Beim Ersetzen eines Terminals darf die alte Abmeldung das neue nicht löschen.
      if (listeners.get(sessionId) === handler) listeners.delete(sessionId)
    }
  }
}
