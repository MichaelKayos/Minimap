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
  /** Ein Subagent, dessen Namen Minimap noch nicht lesen konnte. */
  unnamedSubagent: 'Subagent',
  location: {
    app: 'App',
    terminal: 'Terminal',
    background: 'Hintergrund',
    nowhere: 'nirgends'
  },
  /** Tooltip am Status, die Sätze aus dem Glossar (U12). */
  sessionHint: {
    'needs-you': 'braucht dich: kann ohne dich nicht weiter, etwa wegen einer Erlaubnis oder Frage',
    free: 'frei: fertig, wartet auf deine nächste Nachricht',
    running: 'läuft: arbeitet, du musst nichts tun',
    ended: 'beendet: die Unterhaltung bleibt und lässt sich fortsetzen'
  },
  /** Tooltip am Ort. „nirgends“ wird nicht gezeigt. */
  locationHint: {
    app: 'App: läuft hier in Minimap',
    terminal: 'Terminal: läuft in einem anderen Terminal',
    background: 'Hintergrund: läuft im Hintergrund, ohne offenes Terminal',
    nowhere: 'nirgends: beendet'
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
