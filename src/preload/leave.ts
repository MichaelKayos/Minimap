/**
 * Die Frage des Hauptprozesses, ob ein Fenster schließen darf, hat genau einen
 * Empfänger. Ohne ihn antwortet das Preload-Skript selbst: Eine Oberfläche, die
 * noch nicht angemeldet ist, hat nichts zu verlieren.
 */

/** Der Teil von `ipcRenderer`, den die Frage braucht. */
export interface LeaveIpc {
  on(channel: string, handler: (event: unknown, value: unknown) => void): unknown
}

export function leaveListener(
  ipc: LeaveIpc,
  channel: string,
  answerYes: (requestId: number) => void
): (listener: (requestId: number) => void) => () => void {
  let current: ((requestId: number) => void) | undefined
  ipc.on(channel, (_event, value) => {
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
