/** Texte: siehe ../index.ts. Abschnitt `sidebar`: Seitenleiste mit Explorer und Session-Baum (sessions/42). */
export const sidebar = {
  label: 'Seitenleiste',
  explorer: 'Explorer',
  sessions: 'Sessions',
  nav: {
    label: 'Ansichten',
    allSessions: 'Alle Sessions',
    features: 'Feature Backlog',
    newSessionWithOptions: 'Neue Session mit Optionen …',
    newFeature: 'Neues Feature …'
  },
  /** Für Explorer und Session-Baum: dasselbe Wort wie bisher im Explorer. */
  collapseAll: 'Alle zuklappen',
  search: 'Session suchen',
  noMatch: (query: string) => `Keine Session passt zu „${query}“.`,
  clearSearch: 'Suche leeren',
  empty: 'In diesem Ordner laufen keine Sessions.',
  newSession: 'Neue Session',
  loose: 'Ohne Ticket',
  /** Sessions ohne Ticket, die in der Claude-Desktop-App oder VS Code laufen. */
  hosted: 'In anderer App',
  /** Die Gruppe der Shells (terminal/45); `kind` steht im Namen ihrer Zeilen für Vorleser. */
  shells: { group: 'Terminals', kind: 'Terminal' },
  /** Die Zeile, die beendete Sessions einer Ebene zusammenfasst. */
  ended: (count: number) => `${count} beendet`,
  endedLabel: (count: number) => (count === 1 ? '1 beendete Session' : `${count} beendete Sessions`),
  needsYou: (count: number) => (count === 1 ? '1 braucht dich' : `${count} brauchen dich`),
  ticket: (number: string, title: string) => `Ticket ${number} ${title}`,
  subagents: (count: number) => (count === 1 ? '1 Subagent' : `${count} Subagents`),
  /** Hinter dem Titel einer Session, die schon in einem Feld der Anordnung steht (app-rahmen/39). */
  inField: 'im Feld',
  /** Hinter Session oder „n beendet“, solange sie archiviert bzw. fortgesetzt wird. */
  archiving: 'wird archiviert …',
  resuming: 'wird fortgesetzt …',
  tipHint: 'Klick öffnet im Vollbild · Rechtsklick für mehr',
  cannotOpen: 'Lässt sich nicht öffnen: Minimap weiß noch nicht, wo die Session läuft.',
  retry: 'Erneut versuchen',
  retryHint: 'Enter versucht es erneut.',
  menuLabel: (title: string) => `Aktionen für „${title}“`,
  menu: {
    open: 'Öffnen',
    beside: 'Daneben öffnen',
    rename: 'Umbenennen …',
    archive: 'Archivieren',
    archiveAll: (count: number) => (count === 1 ? '1 Session archivieren' : `Alle ${count} archivieren`),
    openTicket: 'Ticket öffnen',
    link: 'Verknüpfen …',
    changeLink: 'Verknüpfung ändern …',
    stop: 'Beenden …',
    resume: 'Fortsetzen',
    newSession: 'Neue Session zum Ticket …',
    expand: 'Aufklappen',
    collapse: 'Zuklappen'
  },
  archiveFailed: (reason: string) => `Archivieren ging nicht: ${reason}`,
  archiveSomeFailed: (failed: number, total: number, reason: string) =>
    `${failed} von ${total} Sessions ließen sich nicht archivieren: ${reason}`,
  resizer: {
    label: 'Breite der Seitenleiste',
    title: 'Ziehen ändert die Breite, Doppelklick setzt zurück',
    value: (pixels: number) => `${pixels} Pixel`
  }
}

export type SidebarMessages = typeof sidebar
