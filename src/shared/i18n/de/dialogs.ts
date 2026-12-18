/** Meldungen und Rückfragen des Hauptprozesses, dazu die Kontextmenüs. */
export const dialogs = {
  attention: {
    /** Für Screenreader: der Punkt auf dem Symbol in der Taskleiste. */
    overlay: (count: number) => (count === 1 ? '1 Session braucht dich' : `${count} Sessions brauchen dich`)
  },
  diagnostics: {
    startFailed: 'Die Aufzeichnung ließ sich nicht starten.',
    stopFailed: 'Die Aufzeichnung ließ sich nicht vollständig speichern.',
    traceExportPending: 'Eine Chromium-Aufzeichnung wird noch gespeichert.',
    traceExportTimeout: 'Chromium hat den Trace nicht innerhalb der Frist gespeichert.',
    folderFailed: 'Der Diagnoseordner ließ sich nicht öffnen.',
    crashFolderFailed: 'Der Ordner der Absturzberichte ließ sich nicht öffnen.'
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
    nativeClosing: (count: number) =>
      count === 1 ? '1 Agenten-Auftrag wird unterbrochen.' : count + ' Agenten-Aufträge werden unterbrochen.',
    keepTerminals: 'Terminal-Sessions weiterlaufen lassen',
    nativeDetail:
      'Nur Terminal-Sessions können im Hintergrund weiterlaufen. Die Verläufe der Agenten-Sessions bleiben gespeichert.',
    inboxClosing: (count: number) =>
      count === 1 ? '1 Inbox-Turn wird beendet.' : `${count} Inbox-Turns werden beendet.`,
    inboxQuit: (count: number) =>
      count === 1
        ? '1 Inbox-Turn wird beendet. Minimap beenden?'
        : `${count} Inbox-Turns werden beendet. Minimap beenden?`,
    stillRunning: (count: number) =>
      count === 1 ? 'Minimap beenden? 1 Session arbeitet noch.' : `Minimap beenden? ${count} Sessions arbeiten noch.`,
    stillRunningDetail:
      'Sessions, die du nicht beendest, laufen im Hintergrund weiter. Minimap zeigt sie beim nächsten Start wieder.',
    keep: 'Im Hintergrund weiterlaufen lassen',
    stopAll: (count: number) => (count === 1 ? '1 laufende beenden' : `${count} laufende beenden`),
    stopping: (count: number) => (count === 1 ? '1 Session wird beendet …' : `${count} Sessions werden beendet …`),
    cancel: 'Abbrechen',
    stopFailed: (count: number) =>
      count === 1 ? '1 Session ließ sich nicht beenden.' : `${count} Sessions ließen sich nicht beenden.`,
    stopFailedItem: (title: string, reason: string) => `„${title}“: ${reason}`,
    staysOpen: 'Minimap bleibt offen.'
  },
  // Shells, in denen ein Programm läuft, enden mit dem Fenster und mit der App (terminal/44).
  shells: {
    closing: (count: number) =>
      count === 1 ? '1 Terminal wird geschlossen.' : `${count} Terminals werden geschlossen.`,
    quit: (count: number) =>
      count === 1
        ? 'Minimap beenden? 1 Terminal wird geschlossen.'
        : `Minimap beenden? ${count} Terminals werden geschlossen.`,
    quitButton: 'Minimap beenden',
    closeWindow: (count: number) =>
      count === 1
        ? 'Fenster schließen? 1 Terminal wird geschlossen.'
        : `Fenster schließen? ${count} Terminals werden geschlossen.`,
    closeButton: 'Fenster schließen'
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
    /** Mit dem Namen der aktiven Session, in die eingefügt wird (app-rahmen/39). */
    insertInto: (title: string) => `In „${title}“ einfügen`,
    newSession: 'Neue Session mit Datei…',
    /** Dasselbe für mehrere markierte Dateien (session-templates/10). */
    newSessionFiles: (count: number) => `Neue Session mit ${count} Dateien…`,
    /** Nur an Ordnern: eine Shell mit diesem Ordner als Startordner (terminal/46). */
    terminalHere: 'Terminal hier öffnen',
    /** Steht die Datei schon in einem Feld, macht dieser Eintrag es aktiv; die beiden „daneben“-Einträge sind dann aus (app-rahmen/39). */
    activatePane: 'Feld aktivieren',
    reload: 'Neu laden',
    openBeside: 'Rechts daneben öffnen',
    openBelow: 'Darunter öffnen',
    openDefault: 'Im Standardprogramm öffnen',
    copyPath: 'Pfad kopieren',
    showInFolder: { darwin: 'Im Finder zeigen', win32: 'Im Datei-Explorer zeigen', linux: 'Im Dateimanager zeigen' },
    gone: 'Diesen Eintrag gibt es nicht mehr.',
    openFailed: (reason: string) => `Ließ sich nicht öffnen: ${reason}`,
    delete: 'Löschen …'
  },
  // Vor „Im Standardprogramm öffnen“ bei einer Datei, die ein Programm startet (A11).
  runProgram: {
    question: (name: string) => `„${name}“ kann ein Programm starten. Trotzdem öffnen?`,
    detail:
      'Programme und Skripte aus einem Projekt können alles tun, was du tun kannst. Öffne sie nur, wenn du weißt, woher sie kommen.',
    showInFolder: { darwin: 'Im Finder zeigen', win32: 'Im Datei-Explorer zeigen', linux: 'Im Dateimanager zeigen' },
    open: 'Öffnen',
    cancel: 'Abbrechen'
  },
  // Ein Link im Terminal, dessen Text ein anderes Ziel nennt (A2).
  link: {
    title: 'Link öffnen?',
    detail: 'Der Text im Terminal nennt ein anderes Ziel als den Link. Geöffnet würde diese Adresse:',
    shown: 'Text im Terminal:',
    open: 'Im Browser öffnen'
  },
  leaveUnanswered: {
    message: 'Das Fenster antwortet nicht.',
    detail: 'Ungespeicherte Änderungen darin gehen beim Schließen verloren.',
    leave: 'Trotzdem schließen',
    stay: 'Offen lassen'
  },
  // Die Oberfläche eines Fensters ist abgestürzt (A15).
  crash: {
    message: 'Die Ansicht ist abgestürzt',
    detail: 'Die Sessions laufen weiter. „Neu laden“ zeigt sie wieder.',
    reload: 'Neu laden',
    close: 'Fenster schließen'
  },
  unresponsive: {
    message: 'Die Ansicht reagiert nicht',
    detail: 'Die Sessions laufen weiter. „Neu laden“ startet die Ansicht neu, „Warten“ gibt ihr mehr Zeit.',
    reload: 'Neu laden',
    wait: 'Warten'
  },
  loadFailed: {
    message: 'Die Ansicht ließ sich nicht laden',
    detail: (logFolder: string) => `Die Sessions laufen weiter. Was geschah, steht im Protokoll:\n${logFolder}`,
    reload: 'Neu laden',
    close: 'Fenster schließen'
  }
}

export type DialogsMessages = typeof dialogs
