/**
 * Ordnet Ereignisse eines Kanals nach einem Feld des Werts zu, dem Schlüssel des
 * Eintrags (`event(kanal, schema, { key: 'sessionId' })`). So bekommt bei vielen
 * offenen Terminals nur das eine das Ereignis, für das es gedacht ist, und je
 * Kanal gibt es nur einen Abonnenten.
 */
import type { Listen } from './client'

/** Je Wert des Schlüssels gibt es in einem Fenster genau einen Empfänger, etwa ein Terminal je Session. */
export function byKey(
  listen: Listen,
  channel: string,
  key: string
): (value: string, listener: (event: unknown) => void) => () => void {
  const listeners = new Map<unknown, (event: unknown) => void>()
  let listening = false
  return (value, listener) => {
    if (!listening) {
      listening = true
      listen(channel, (event) => {
        // Der Wert kommt vom Hauptprozess nach dem Vertrag; der Schlüssel ist ein Feld mit Text.
        if (typeof event === 'object' && event !== null) listeners.get((event as Record<string, unknown>)[key])?.(event)
      })
    }
    const handler = (event: unknown): void => listener(event)
    listeners.set(value, handler)
    return () => {
      // Beim Ersetzen eines Terminals darf die alte Abmeldung das neue nicht löschen.
      if (listeners.get(value) === handler) listeners.delete(value)
    }
  }
}
