/** Das App-Menü. Die Standard-Einträge behalten ihre `role`, nur der Name kommt von hier. */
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
    fileSearch: 'Datei suchen …',
    startPage: 'Startseite',
    close: 'Fenster schließen',
    quit: 'Beenden'
  },
  edit: {
    label: 'Bearbeiten',
    undo: 'Widerrufen',
    redo: 'Wiederholen',
    cut: 'Ausschneiden',
    copy: 'Kopieren',
    paste: 'Einsetzen',
    selectAll: 'Alles auswählen'
  },
  view: {
    label: 'Darstellung',
    reload: 'Neu laden',
    forceReload: 'Neu laden ohne Zwischenspeicher',
    devTools: 'Entwicklerwerkzeuge',
    resetZoom: 'Originalgröße',
    zoomIn: 'Vergrößern',
    zoomOut: 'Verkleinern',
    fullScreen: 'Vollbild'
  },
  diagnostics: {
    label: 'Diagnose',
    start: 'Performance-Aufzeichnung starten',
    stop: 'Aufzeichnung speichern',
    openFolder: 'Diagnoseordner öffnen'
  },
  window: {
    label: 'Fenster',
    minimize: 'Minimieren',
    zoom: 'Zoomen',
    front: 'Alle nach vorn bringen'
  }
}

export type MenuMessages = typeof menu
