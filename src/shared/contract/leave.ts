/**
 * Die Frage des Hauptprozesses, ob ein Fenster schließen darf, hat genau einen
 * Empfänger. Ohne ihn antwortet der Client selbst: Eine Oberfläche, die noch
 * nicht angemeldet ist, hat nichts zu verlieren.
 */
import type { Listen } from './client'

export function leaveListener(
  listen: Listen,
  channel: string,
  answerYes: (requestId: number) => void
): (listener: (requestId: number) => void) => () => void {
  let current: ((requestId: number) => void) | undefined
  listen(channel, (value) => {
    // Der Wert kommt vom Hauptprozess nach dem Vertrag.
    const requestId = value as number
    if (current) current(requestId)
    else answerYes(requestId)
  })
  return (listener) => {
    const handler = (requestId: number): void => listener(requestId)
    current = handler
    return () => {
      // Eine alte Abmeldung darf eine neuere Anmeldung nicht löschen.
      if (current === handler) current = undefined
    }
  }
}
