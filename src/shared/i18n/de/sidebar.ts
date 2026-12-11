/** Texte: siehe ../index.ts. Abschnitt `sidebar`: Seitenleiste mit Explorer und Session-Baum (sessions/42). */
export const sidebar = {
  label: 'Seitenleiste',
  tabs: { sessions: 'Work', explorer: 'Dateien', worktrees: 'Worktrees' },
  sessions: 'Sessions',
  /** Der Reiter „Worktrees“ (worktree-management/09, Spec „Anzeige und Verwaltung“). */
  worktreeList: {
    label: 'Worktrees',
    search: 'Worktrees suchen',
    noMatch: (query: string) => `Kein Worktree passt zu „${query}“.`,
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
    /** Was Aufräumen oder Entfernen sperrt, hinter dem gesperrten Eintrag: „Aufräumen · 1 Session läuft“ (worktree-management/18, Q38). */
    held: {
      sessions: (count: number) => (count === 1 ? '1 Session läuft' : `${count} Sessions laufen`),
      terminals: (count: number) => (count === 1 ? '1 Terminal offen' : `${count} Terminals offen`)
    },
    menu: {
      openFolder: { darwin: 'Im Finder öffnen', win32: 'Im Explorer öffnen', linux: 'Im Dateimanager öffnen' },
      openTerminal: 'Im Terminal öffnen',
      copyPath: 'Pfad kopieren',
      merge: 'Zusammenführen …',
      cleanUp: 'Aufräumen',
      removeEntry: 'Eintrag entfernen …',
      /** Ordner weg, Branch bleibt (worktree-management/17, Q36). */
      removeWorktree: 'Worktree entfernen …',
      /** Die Vorbereitung nachholen (worktree-management/20). */
      prepare: 'Vorbereiten'
    },
    openFailed: 'Der Ordner ließ sich nicht öffnen.',
    mergeFailed: 'Zusammenführen ließ sich nicht starten.',
    /** Rückfrage „Aufräumen“ (worktree-management/11, Q18, Q25). */
    cleanUpDialog: {
      title: (name: string) => `${name} aufräumen?`,
      folder: 'Ordner',
      branch: 'Branch',
      sessions: 'Nicht mehr fortsetzbar',
      /** Freie Sessions, die Minimap vor dem Aufräumen beendet (worktree-management/18, Q38). */
      ending: 'Wird beendet',
      ignored: 'Geht verloren',
      moreIgnored: (count: number) => `und ${count} weitere`,
      reading: 'Wird gelesen …',
      running: 'Wird aufgeräumt …',
      confirm: 'Aufräumen',
      retry: 'Erneut versuchen',
      /** Nach `branch-kept`: der nächste Schritt (worktree-management/18). */
      deleteBranch: 'Branch löschen …',
      done: (name: string) => `${name} aufgeräumt`,
      failed: {
        unknown: 'Git kennt diesen Worktree nicht mehr.',
        changed: 'Nicht mehr zusammengeführt und sauber. Nichts wurde entfernt.',
        running: 'Eine Session oder ein Terminal läuft darin. Nichts wurde entfernt.',
        'stop-failed': 'Eine Session ließ sich nicht beenden. Der Worktree bleibt.',
        locked: 'Der Worktree ist von anderer Seite gesperrt. Nichts wurde entfernt.',
        'base-elsewhere': 'Der Hauptordner steht nicht auf der Basis. Nichts wurde entfernt.',
        unmerged: 'Der Branch steckt nicht im Branch des Hauptordners. Nichts wurde entfernt.',
        git: 'Git hat nicht geantwortet. Nichts wurde entfernt.',
        'remove-refused': 'Git hat das Entfernen verweigert. Der Worktree bleibt.',
        timeout: 'Das Entfernen wurde nach zu langer Zeit abgebrochen. Der Ordner kann zum Teil gelöscht sein.',
        'branch-kept': 'Der Worktree ist entfernt, der Branch blieb.'
      }
    },
    /** Rückfrage „Worktree entfernen …“ (worktree-management/17, Q36): der Branch bleibt. */
    removeWorktreeDialog: {
      title: (name: string) => `${name} entfernen?`,
      folder: 'Ordner',
      branch: 'Bleibt',
      sessions: 'Nicht mehr fortsetzbar',
      ending: 'Wird beendet',
      ignored: 'Geht verloren',
      moreIgnored: (count: number) => `und ${count} weitere`,
      reading: 'Wird gelesen …',
      running: 'Wird entfernt …',
      confirm: 'Entfernen',
      retry: 'Erneut versuchen',
      done: (name: string) => `${name} entfernt`,
      failed: {
        unknown: 'Git kennt diesen Worktree nicht mehr.',
        changed: 'Nicht mehr sauber oder voraus. Nichts wurde entfernt.',
        running: 'Eine Session oder ein Terminal läuft darin. Nichts wurde entfernt.',
        'stop-failed': 'Eine Session ließ sich nicht beenden. Der Worktree bleibt.',
        locked: 'Der Worktree ist von anderer Seite gesperrt. Nichts wurde entfernt.',
        detached: 'Ohne Branch. Nichts wurde entfernt.',
        git: 'Git hat nicht geantwortet. Nichts wurde entfernt.',
        'remove-refused': 'Git hat das Entfernen verweigert. Der Worktree bleibt.',
        timeout: 'Das Entfernen wurde nach zu langer Zeit abgebrochen. Der Ordner kann zum Teil gelöscht sein.'
      }
    },
    /** Rückfrage „Branch löschen …“ nach `branch-kept` (worktree-management/18): nur `branch -d`. */
    deleteBranchDialog: {
      title: (branch: string) => `Branch ${branch} löschen?`,
      branch: 'Branch',
      running: 'Wird gelöscht …',
      confirm: 'Branch löschen',
      failed: {
        unknown: 'Minimap kennt diesen Branch nicht mehr.',
        refused: 'Git hat das Löschen verweigert. Der Branch bleibt.',
        git: 'Git hat nicht geantwortet. Der Branch bleibt.'
      }
    },
    /** Rückfrage „Eintrag entfernen …“ bei „fehlt“ (worktree-management/11, Q30). */
    removeEntryDialog: {
      title: (count: number) => (count === 1 ? 'Eintrag entfernen?' : `${count} Einträge entfernen?`),
      missing: 'Ordner fehlen',
      kept: 'Bleibt',
      none: 'Kein Eintrag zu entfernen.',
      reading: 'Wird gelesen …',
      running: 'Wird entfernt …',
      confirm: 'Entfernen',
      failed: {
        unknown: 'Dieser Ordner ist nicht der Hauptordner eines Repos.',
        changed: 'Die Einträge haben sich geändert. Nichts wurde entfernt.',
        git: 'Git hat nicht geantwortet. Nichts wurde entfernt.',
        kept: 'Git hat nicht alle Einträge entfernt; gesperrte bleiben.',
        unconfirmed: 'Git hat danach nicht geantwortet. Ob die Einträge entfernt sind, ist offen.'
      }
    },
    /** „Vorbereiten“ (worktree-management/20): der Schritt, die Rückfrage zu den Befehlen (Q34), Abbrechen. */
    prepareDialog: {
      title: (name: string) => `${name} vorbereiten`,
      starting: 'Wird vorbereitet …',
      cancelling: 'Wird abgebrochen …',
      done: (name: string) => `${name} vorbereitet`,
      close: 'Schließen',
      failed: {
        unknown: 'Git kennt diesen Worktree nicht mehr.',
        missing: 'Der Ordner des Worktrees fehlt.',
        prepared: 'Der Worktree ist schon vorbereitet.',
        held: 'Eine Session oder ein Terminal läuft darin.',
        busy: 'Die Vorbereitung läuft schon.',
        git: 'Die Vorbereitung ließ sich nicht starten.'
      }
    }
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
  /** Die Gruppe der Shells (terminal/45); `kind` steht im Namen ihrer Zeilen für Vorleser. */
  shells: { group: 'Terminals', kind: 'Terminal' },
  /** Die Zeile, die beendete Sessions einer Ebene zusammenfasst. */
  ended: (count: number) => `${count} beendet`,
  endedLabel: (count: number) => (count === 1 ? '1 beendete Session' : `${count} beendete Sessions`),
  /** Vor dem, was unter einer Session geschieht: „darunter 1 braucht dich“. */
  beneath: 'darunter',
  needsYou: (count: number) => (count === 1 ? '1 braucht dich' : `${count} brauchen dich`),
  ticket: (number: string, title: string) => `Ticket ${number} ${title}`,
  subagents: (count: number) => (count === 1 ? '1 Subagent' : `${count} Subagents`),
  /** Hinter dem Titel einer Session, die schon in einem Feld der Anordnung steht (app-rahmen/39). */
  inField: 'im Feld',
  /** Hinter Session oder „n beendet“, solange sie archiviert bzw. fortgesetzt wird. */
  archiving: 'wird archiviert …',
  resuming: 'wird fortgesetzt …',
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
    endSession: 'Session beenden',
    resume: 'Fortsetzen',
    startSessionHere: 'Neue Session hier starten',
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
