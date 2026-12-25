/**
 * Das App-Menü. Die Standard-Einträge behalten ihre `role`, nur der Name kommt
 * von hier. Wo Windows, Linux und macOS andere Wörter haben, steht der Text je System
 * (U14): Das Menü wählt nur nach `host`, es verzweigt nicht.
 */
interface PerHost {
  darwin: string
  win32: string
  linux: string
}

export const menu = {
  app: {
    about: 'Über Minimap',
    services: 'Dienste',
    hide: 'Minimap ausblenden',
    hideOthers: 'Andere ausblenden',
    unhide: 'Alle einblenden',
    quit: 'Minimap beenden'
  },
  file: {
    label: 'Datei',
    newSession: 'Neue Session',
    newSessionDialog: 'Neue Session mit Optionen …',
    newTerminal: 'Neues Terminal',
    fileSearch: 'Datei suchen …',
    openFolder: 'Ordner öffnen …',
    // Wortlaut aus setup-onboarding/01; sonst heißt die Umgebung in der Oberfläche „Ordner“.
    setup: 'Projekt einrichten …',
    save: 'Speichern',
    autoSave: 'Automatisch speichern',
    startPage: 'Startseite',
    close: 'Fenster schließen',
    // Nicht nur „Beenden“: Das klänge wie „Session beenden“.
    quit: 'Minimap beenden'
  },
  go: {
    label: 'Gehe zu',
    backToGrid: 'Zurück zu den Sessions',
    features: 'Feature Backlog',
    explorer: 'Explorer',
    sessions: 'Sessions',
    nextNeedsYou: 'Nächste Session, die dich braucht',
    workspace: 'Workspace',
    workflows: 'Workflows',
    workContexts: 'Arbeitsstände',
    worktrees: 'Worktrees',
    projectMap: 'Projektkarte',
    settings: 'Einstellungen',
    splitRight: 'Rechts teilen',
    splitDown: 'Unten teilen',
    maximize: 'Feld vergrößern oder wiederherstellen',
    closePane: 'Feld schließen',
    paneLeft: 'Feld links',
    paneRight: 'Feld rechts',
    paneUp: 'Feld darüber',
    paneDown: 'Feld darunter',
    nextTab: 'Nächster Tab',
    previousTab: 'Voriger Tab',
    lastTab: 'Letzter Tab',
    newTab: 'Neuer Workspace-Tab',
    closeTab: 'Tab schließen',
    moveTabLeft: 'Tab nach links verschieben',
    moveTabRight: 'Tab nach rechts verschieben'
  },
  edit: {
    label: 'Bearbeiten',
    undo: { darwin: 'Widerrufen', win32: 'Rückgängig', linux: 'Rückgängig' } satisfies PerHost,
    redo: 'Wiederholen',
    cut: 'Ausschneiden',
    copy: 'Kopieren',
    paste: { darwin: 'Einsetzen', win32: 'Einfügen', linux: 'Einfügen' } satisfies PerHost,
    selectAll: 'Alles auswählen'
  },
  view: {
    label: { darwin: 'Darstellung', win32: 'Ansicht', linux: 'Ansicht' } satisfies PerHost,
    sidebar: 'Seitenleiste',
    gitBar: 'Git-Leiste',
    reload: 'Neu laden',
    forceReload: 'Neu laden ohne Zwischenspeicher',
    devTools: 'Entwicklerwerkzeuge',
    resetZoom: 'Originalgröße',
    zoomIn: 'Vergrößern',
    zoomOut: 'Verkleinern',
    fullScreen: 'Vollbild'
  },
  help: {
    label: 'Hilfe',
    about: 'Über Minimap',
    logFolder: 'Protokoll-Ordner öffnen'
  },
  diagnostics: {
    label: 'Diagnose',
    start: 'Performance-Aufzeichnung starten',
    stop: 'Aufzeichnung speichern',
    openFolder: 'Diagnoseordner öffnen',
    openCrashFolder: 'Absturzberichte-Ordner öffnen',
    devTools: 'Entwicklerwerkzeuge öffnen'
  },
  window: {
    label: 'Fenster',
    minimize: 'Minimieren',
    zoom: 'Zoomen',
    front: 'Alle nach vorn bringen'
  },
  /**
   * Der Tray der App (ADR 0025, app-rahmen/78): festes Symbol, Tooltip mit dem
   * Autopilot als Wort (`autopilot.on`, `off`, `paused`), im Menü je offenem
   * Ordner „Zeigen“, der Autopilot, die Einträge der Inbox und „Beenden“.
   * Ohne Ordner „Minimap öffnen“: Unter Linux kommt der Linksklick nicht überall
   * an, ein verborgenes Fenster bleibt so erreichbar (app-rahmen/79).
   */
  tray: {
    tooltip: (autopilot: string) => `Minimap · Autopilot ${autopilot}`,
    show: (folder: string) => `${folder} zeigen`,
    open: 'Minimap öffnen',
    autopilot: (word: string) => `Autopilot ${word}`,
    quit: 'Minimap beenden',
    /** Der Hinweis beim ersten Verbergen eines Fensters, einmal und ruhig in der App (app-rahmen/79). */
    hidden: 'Minimap läuft weiter.',
    hiddenDetail: (menuBar: boolean): string =>
      menuBar
        ? 'Das Fenster ist nur verborgen, Shells und Terminals laufen weiter. Zeigen und Beenden über das Symbol in der Menüleiste.'
        : 'Das Fenster ist nur verborgen, Shells und Terminals laufen weiter. Zeigen und Beenden über das Symbol im Statusbereich.'
  }
}

export type MenuMessages = typeof menu
