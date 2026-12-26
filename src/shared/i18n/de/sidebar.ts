import { branchKept, removalFailed } from './worktree-removal'
import { pageContext } from './page-context'

/** Was die Rückfragen „Aufräumen“ und „Worktree entfernen …“ gleich nennen. */
const removalLabels = {
  folder: 'Ordner',
  sessions: 'Nicht mehr fortsetzbar',
  /** Freie Sessions, die Minimap vor dem Entfernen beendet (worktree-management/18, Q38). */
  ending: 'Wird beendet',
  ignored: 'Geht verloren',
  untracked: 'Der Worktree enthält nicht verfolgte Dateien und bleibt deshalb erhalten.',
  moreIgnored: (count: number) => `und ${count} weitere`,
  reading: 'Wird gelesen …',
  retry: 'Erneut versuchen'
}

/** Was Aufräumen und „Worktree entfernen …“ gleich sperrt. */
const heldFailed = {
  running: 'Eine Session oder ein Terminal läuft darin. Nichts wurde entfernt.',
  'stop-failed': 'Eine Session ließ sich nicht beenden. Der Worktree bleibt.',
  locked: 'Der Worktree ist von anderer Seite gesperrt. Nichts wurde entfernt.'
}

/** Texte: siehe ../index.ts. Abschnitt `sidebar`: Seitenleiste mit Explorer und Session-Baum (sessions/42). */
export const sidebar = {
  label: 'Seitenleiste',
  rightLabel: 'Rechte Seitenleiste',
  /** Der Schalter bei geschlossener rechter Seitenleiste mit vorhandenem Entwurf (M15, D53). */
  rightDraft: 'Entwurf',
  rightLabelDraft: 'Rechte Seitenleiste · Entwurf vorhanden',
  toRightSidebar: 'In rechte Seitenleiste verschieben',
  inRightSidebar: 'In rechter Seitenleiste',
  toWorkspace: 'In den Workspace verschieben',
  dragToWorkspace: 'In den Workspace ziehen',
  dropWorkspace: 'Im Workspace öffnen',
  clearRightSidebar: 'Rechte Seitenleiste leeren',
  dropRightSidebar: 'In rechter Seitenleiste öffnen',
  pageContext,
  emptyActions: {
    label: 'In rechter Seitenleiste öffnen',
    runningSession: 'Laufende Session öffnen',
    existingTerminal: 'Vorhandenes Terminal öffnen',
    noSessions: 'Keine laufenden Sessions verfügbar.',
    noTerminals: 'Keine Terminals verfügbar.'
  },
  /** Das Ribbon links der Seitenleiste (app-rahmen/65): Bereiche, Einstellungen, Ein- und Ausklappen. */
  ribbon: {
    warning: 'Prüfen',
    imports: 'Import & Sync',
    label: 'Bereiche',
    /** Der Name eines Bereichs für Vorleser, mit dem Wort seines Zählers (app-rahmen/69). */
    areaLabel: (name: string, count: string) => `${name}, ${count}`,
    mapGap: 'Für diesen Eintrag ist noch keine Funktion im Produktmodell verknüpft.',
    mapBack: 'Zurück zur Projektkarte',
    mapFeatures: 'Features auf der Karte',
    mapDays: 'Verlauf in Tagen',
    mapAll: '0 zeigt den gesamten Verlauf.',
    mapEmpty: 'Keine Features im Projekt.',
    mapUnavailable: 'Dieser Eintrag ist nicht mehr verfügbar.',
    areas: {
      workspace: 'Workspace',
      sessions: 'Sessions',
      features: 'Feature Backlog',
      workflows: 'Workflows',
      explorer: 'Dateien',
      workContexts: 'Arbeitsstände',
      projectMap: 'Projektkarte'
    },
    settings: 'Einstellungen',
    expand: 'Leiste ausklappen',
    collapse: 'Leiste einklappen',
    /** Das Kontextmenü (app-rahmen/77). */
    menu: {
      label: 'Leiste anpassen',
      hide: 'Ausblenden',
      up: 'Nach oben',
      down: 'Nach unten',
      show: (name: string) => `${name} einblenden`,
      reset: 'Zurücksetzen'
    },
    /** Unter „Feature Backlog“ im ausgeklappten Ribbon, neutral (app-rahmen/69). */
    features: (count: number) => (count === 1 ? '1 Feature' : `${count} Features`)
  },
  sessions: 'Sessions',
  /** Der Reiter „Worktrees“ (worktree-management/09, Spec „Anzeige und Verwaltung“). */
  worktreeList: {
    label: 'Worktrees',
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
    /** Was Aufräumen oder Entfernen sperrt, hinter dem gesperrten Eintrag: „Aufräumen · 1 Session läuft“ (worktree-management/18, Q38). */
    held: {
      sessions: (count: number) => (count === 1 ? '1 Session läuft' : `${count} Sessions laufen`),
      terminals: (count: number) => (count === 1 ? '1 Terminal offen' : `${count} Terminals offen`)
    },
    /** Die leisen Aktionen neben dem Schritt im Kopf der Ansicht (worktree-management/28), nur vorgelesen. */
    tools: 'Werkzeuge',
    /** Der Name der Navigation „Alle Sessions › Name“ (worktree-management/33), nur vorgelesen. */
    trail: 'Rückweg',
    /** Angesagt, wenn der Schritt des offenen Worktrees wechselt; ohne `step` ist keiner dran (worktree-management/33). */
    stepChanged: (name: string, step: string | undefined) => `${name}: ${step ?? 'kein Schritt'}`,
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
      ...removalLabels,
      title: (name: string) => `${name} aufräumen?`,
      branch: 'Branch',
      running: 'Wird aufgeräumt …',
      confirm: 'Aufräumen',
      /** Nach `branch-kept`: der nächste Schritt (worktree-management/18). */
      deleteBranch: 'Branch löschen …',
      done: (name: string) => `${name} aufgeräumt`,
      failed: {
        ...removalFailed,
        ...heldFailed,
        changed: 'Nicht mehr zusammengeführt und sauber. Nichts wurde entfernt.',
        'base-elsewhere': 'Der Hauptordner steht nicht auf der Basis. Nichts wurde entfernt.',
        unmerged: 'Der Branch steckt nicht im Branch des Hauptordners. Nichts wurde entfernt.',
        'branch-kept': branchKept
      }
    },
    /** Rückfrage „Worktree entfernen …“ (worktree-management/17, Q36): der Branch bleibt. */
    removeWorktreeDialog: {
      ...removalLabels,
      title: (name: string) => `${name} entfernen?`,
      branch: 'Bleibt',
      running: 'Wird entfernt …',
      confirm: 'Entfernen',
      done: (name: string) => `${name} entfernt`,
      failed: {
        ...removalFailed,
        ...heldFailed,
        changed: 'Nicht mehr sauber oder voraus. Nichts wurde entfernt.',
        detached: 'Ohne Branch. Nichts wurde entfernt.'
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
        unknown: removalFailed.unknown,
        missing: 'Der Ordner des Worktrees fehlt.',
        prepared: 'Der Worktree ist schon vorbereitet.',
        held: 'Eine Session oder ein Terminal läuft darin.',
        busy: 'Die Vorbereitung läuft schon.',
        git: 'Die Vorbereitung ließ sich nicht starten.'
      }
    }
  },
  /** Die Listen unter Workspace und Feature Backlog (app-rahmen/70); leer ohne Hinweissatz. */
  lists: {
    workspaces: 'Workspaces',
    unsaved: 'ungespeichert',
    panes: 'Felder der Anordnung',
    noPanes: 'Keine Felder',
    features: 'Features',
    noFeatures: 'Keine Features',
    tickets: (count: number) => (count === 1 ? '1 Ticket' : `${count} Tickets`)
  },
  /** Die Kopfzeile je Bereich (app-rahmen/66): Mit offenem Eintrag führt der Name zurück zur Übersicht. */
  heading: {
    backTo: (area: string) => `Zurück zu ${area}`
  },
  nav: {
    allSessions: 'Alle Sessions',
    newSessionWithOptions: 'Neue Session mit Optionen …',
    newFeature: 'Neues Feature …'
  },
  /** Für Explorer und Session-Baum: dasselbe Wort wie bisher im Explorer. */
  collapseAll: 'Alle zuklappen',
  empty: 'In diesem Ordner laufen keine Sessions.',
  newSession: 'Neue Session',
  /** Die Chats eines Gesprächs (remote-control/72). */
  tree: {
    from: (title: string) => `aus „${title}“`,
    origins: (count: number) => `Aus ${count} Zweigen`,
    branches: (count: number) => (count === 1 ? '1 Zweig' : `${count} Zweige`)
  },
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
  /** Ohne Gruppierung (app-rahmen/73): „Feature › Ticketnummer“ oder nur das Feature. */
  place: (feature: string, ticket?: string) => (ticket ? `${feature} › ${ticket}` : feature),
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
    unarchive: 'Wiederherstellen',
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
    rightLabel: 'Breite der rechten Seitenleiste',
    title: 'Ziehen ändert die Breite, Doppelklick setzt zurück',
    value: (pixels: number) => `${pixels} Pixel`
  }
}

export type SidebarMessages = typeof sidebar
