/** Meldungen und Rückfragen des Hauptprozesses, dazu die Kontextmenüs. */
export const dialogs = {
  diagnostics: {
    startFailed: 'Die Aufzeichnung ließ sich nicht starten.',
    stopFailed: 'Die Aufzeichnung ließ sich nicht vollständig speichern.',
    folderFailed: 'Der Diagnoseordner ließ sich nicht öffnen.'
  },
  quit: {
    stillRunning: (count: number) =>
      count === 1 ? '1 Session läuft weiter im Hintergrund.' : `${count} Sessions laufen weiter im Hintergrund.`,
    keep: 'Weiterlaufen lassen',
    stopAll: 'Alle beenden',
    cancel: 'Abbrechen',
    stopFailed: (count: number) =>
      count === 1 ? '1 Session ließ sich nicht beenden.' : `${count} Sessions ließen sich nicht beenden.`,
    stopFailedItem: (title: string, reason: string) => `„${title}“: ${reason}`,
    staysOpen: 'Minimap bleibt offen.'
  },
  stop: {
    question: (title: string) => `„${title}“ beenden?`,
    stillRunning: (title: string) => `„${title}“ läuft noch. Beenden?`,
    canResume: 'Die Unterhaltung bleibt erhalten und lässt sich fortsetzen.',
    disconnects: 'Die Terminalverbindung wird getrennt.',
    failed: (title: string) => `„${title}“ ließ sich nicht beenden.`
  },
  environment: {
    cannotOpen: 'Dieser Ordner lässt sich nicht öffnen.',
    notAFolder: (path: string) => `Kein Ordner: ${path}`,
    notSaved: 'Die Liste der Umgebungen ließ sich nicht speichern.'
  },
  entryMenu: {
    insert: 'In Session einfügen',
    openDefault: 'Im Standardprogramm öffnen',
    copyPath: 'Pfad kopieren',
    showInFinder: 'Im Finder zeigen',
    showInExplorer: 'Im Datei-Explorer zeigen',
    gone: 'Diesen Eintrag gibt es nicht mehr.',
    openFailed: (reason: string) => `Ließ sich nicht öffnen: ${reason}`
  }
}

export type DialogsMessages = typeof dialogs
