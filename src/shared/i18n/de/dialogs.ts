/** Meldungen und Rückfragen des Hauptprozesses, dazu die Kontextmenüs. */
export const dialogs = {
  attention: {
    /** Für Screenreader: der Punkt auf dem Symbol in der Taskleiste. */
    overlay: (count: number) => (count === 1 ? '1 Session braucht dich' : `${count} Sessions brauchen dich`)
  },
  diagnostics: {
    startFailed: 'Die Aufzeichnung ließ sich nicht starten.',
    stopFailed: 'Die Aufzeichnung ließ sich nicht vollständig speichern.',
    folderFailed: 'Der Diagnoseordner ließ sich nicht öffnen.'
  },
  about: {
    message: 'Minimap',
    /** `claude`: die gefundene Version, `null`, wenn keine gefunden wurde. */
    detail: (minimap: string, electron: string, claude: string | null) =>
      `Version ${minimap}\nElectron ${electron}\nClaude Code ${claude ?? 'nicht gefunden'}`,
    logFolderFailed: 'Der Protokoll-Ordner ließ sich nicht öffnen.'
  },
  appStart: {
    failed: 'Minimap konnte nicht starten.',
    detail: (reason: string, logFolder: string) => `${reason}\n\nProtokoll: ${logFolder}`
  },
  quit: {
    stillRunning: (count: number) =>
      count === 1 ? 'Minimap beenden? 1 Session arbeitet noch.' : `Minimap beenden? ${count} Sessions arbeiten noch.`,
    stillRunningDetail: 'Sessions, die du nicht beendest, laufen im Hintergrund weiter. Minimap zeigt sie beim nächsten Start wieder.',
    keep: 'Im Hintergrund weiterlaufen lassen',
    stopAll: (count: number) => (count === 1 ? '1 laufende beenden' : `${count} laufende beenden`),
    stopping: (count: number) => (count === 1 ? '1 Session wird beendet …' : `${count} Sessions werden beendet …`),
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
    notSaved: 'Die Liste der Ordner ließ sich nicht speichern.'
  },
  entryMenu: {
    insert: 'In Session einfügen',
    openBeside: 'Daneben öffnen',
    openDefault: 'Im Standardprogramm öffnen',
    copyPath: 'Pfad kopieren',
    showInFinder: 'Im Finder zeigen',
    showInExplorer: 'Im Datei-Explorer zeigen',
    gone: 'Diesen Eintrag gibt es nicht mehr.',
    openFailed: (reason: string) => `Ließ sich nicht öffnen: ${reason}`
  }
}

export type DialogsMessages = typeof dialogs
