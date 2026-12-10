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
    splitRight: 'Rechts teilen',
    splitDown: 'Unten teilen',
    maximize: 'Feld vergrößern oder wiederherstellen',
    closePane: 'Feld schließen',
    paneLeft: 'Feld links',
    paneRight: 'Feld rechts',
    paneUp: 'Feld darüber',
    paneDown: 'Feld darunter'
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
  }
}

export type MenuMessages = typeof menu
