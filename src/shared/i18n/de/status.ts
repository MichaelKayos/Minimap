/** Die Wörter für Status, Subagent-Status und Ort wie im Glossar. */
export const status = {
  session: {
    'needs-you': 'braucht dich',
    free: 'frei',
    running: 'läuft',
    ended: 'beendet'
  },
  subagent: {
    running: 'läuft',
    finished: 'fertig',
    unknown: 'unbekannt'
  },
  location: {
    app: 'App',
    terminal: 'Terminal',
    background: 'Hintergrund',
    nowhere: 'nirgends'
  },
  stopPhase: {
    checking: 'Minimap prüft, ob die Session noch läuft …',
    confirming: 'Wartet auf Bestätigung …',
    disconnecting: 'Die Terminalverbindung wird getrennt …',
    verifying: 'Minimap prüft den Status nach dem Trennen …',
    stopping: 'Claude Code beendet die Session …'
  }
}

export type StatusMessages = typeof status
