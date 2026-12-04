/**
 * Ordnet Ereignisse eines Kanals vor dem Übergang in die Oberfläche der
 * Session zu. So bekommt bei vielen offenen Terminals nur das eine das
 * Ereignis, für das es gedacht ist, und je Kanal gibt es nur einen Empfänger.
 */

/** Der Teil von `ipcRenderer`, den die Zuordnung braucht. */
export interface SessionIpc {
  on(channel: string, handler: (event: unknown, value: unknown) => void): unknown
}

/** Pro Session gibt es in einem Fenster genau ein Terminal, also einen Empfänger. */
export function bySession<T extends { sessionId: string }>(
  ipc: SessionIpc,
  channel: string
): (sessionId: string, listener: (value: T) => void) => () => void {
  const listeners = new Map<string, (value: T) => void>()
  let listening = false
  return (sessionId, listener) => {
    if (!listening) {
      listening = true
      // Der Wert kommt vom Hauptprozess nach dem Vertrag.
      ipc.on(channel, (_event, value) => {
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
