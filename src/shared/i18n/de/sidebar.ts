/** Texte: siehe ../index.ts. Abschnitt `sidebar`: Seitenleiste mit Explorer und Session-Baum (sessions/42). */
export const sidebar = {
  label: 'Seitenleiste',
  explorer: 'Explorer',
  sessions: 'Sessions',
  worktrees: 'Worktrees',
  /** Der Reiter „Worktrees“ (worktree-management/09, Spec „Anzeige und Verwaltung“). */
  worktreeList: {
    label: 'Worktrees',
    count: (count: number) => (count === 1 ? '1 Worktree' : `${count} Worktrees`),
    mainFolder: 'Hauptordner',
    mainLabel: (branch: string, sessions: number) =>
      `Hauptordner${branch ? `, ${branch}` : ''}, ${sessions === 1 ? '1 Session' : `${sessions} Sessions`}`,
    noGit: 'Kein Git',
    none: 'Keine Worktrees',
    merged: (count: number) => `Zusammengeführt (${count})`,
    noOwner: 'ohne Besitzer',
    more: (count: number) => `+${count}`,
    moreLabel: (count: number) => (count === 1 ? '1 weitere Session' : `${count} weitere Sessions`),
    actions: (name: string) => `Aktionen für ${name}`,
    cleanUp: 'Aufräumen',
    menu: {
      openFolder: { darwin: 'Im Finder öffnen', win32: 'Im Explorer öffnen', linux: 'Im Dateimanager öffnen' },
      openTerminal: 'Im Terminal öffnen',
      copyPath: 'Pfad kopieren',
      merge: 'Zusammenführen …',
      cleanUp: 'Aufräumen',
      removeEntry: 'Eintrag entfernen …'
    },
    openFailed: 'Der Ordner ließ sich nicht öffnen.'
  },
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
  /** Die Zeile, die beendete Sessions einer Ebene zusammenfasst. */
  ended: (count: number) => `${count} beendet`,
  endedLabel: (count: number) => (count === 1 ? '1 beendete Session' : `${count} beendete Sessions`),
  needsYou: (count: number) => (count === 1 ? '1 braucht dich' : `${count} brauchen dich`),
  ticket: (number: string, title: string) => `Ticket ${number} ${title}`,
  subagents: (count: number) => (count === 1 ? '1 Subagent' : `${count} Subagents`),
  /** Hinter dem Titel einer Session, die schon in einem Feld der Anordnung steht (app-rahmen/39). */
  inField: 'im Feld',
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
