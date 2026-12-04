/**
 * Texte: siehe ../index.ts. Abschnitt `sessionDialogs`: Neue Session,
 * Umbenennen, Beenden, Fortsetzen, Hinweis beim Start, Archiv und Beendet.
 */
export const sessionDialogs = {
  closeDialog: 'Dialog schließen',
  cancel: 'Abbrechen',
  newSession: {
    title: 'Neue Session',
    folder: 'Startordner',
    model: 'Modell',
    effort: 'Effort',
    permissionMode: 'Berechtigungsmodus',
    /** Die Wahl ohne Schalter; mit dem Wert, der dann aus den Claude-Einstellungen gilt. */
    standard: (value: string | undefined) => (value ? `Standard (${value})` : 'Standard'),
    bypassWarning: '– ohne jede Rückfrage',
    name: 'Name',
    prompt: 'Erste Nachricht',
    optional: '(optional)',
    start: 'Starten'
  },
  rename: {
    title: 'Session umbenennen',
    newName: 'Neuer Name',
    gone: 'Die Session ist nicht mehr verfügbar.',
    renaming: 'Wird umbenannt …',
    rename: 'Umbenennen',
    /** Gesperrt: der Grund dahinter. */
    blocked: (reason: string) => `Umbenennen: ${reason}`
  },
  stop: {
    stop: 'Beenden',
    stopSession: 'Session beenden',
    stopping: 'Wird beendet',
    blocked: (reason: string) => `Beenden: ${reason}`
  },
  resume: {
    resume: 'Fortsetzen',
    resuming: 'Wird fortgesetzt …',
    failed: (reason: string) => `Fortsetzen nicht möglich: ${reason}`
  },
  startupHint: {
    title: 'Minimap kann noch nicht starten',
    /** `shell` aus `shell` unten, je Plattform. */
    install: (shell: string) => `Installieren mit diesem Befehl ${shell}:`,
    update: (shell: string) => `Aktualisieren mit diesem Befehl ${shell}:`,
    shell: { darwin: 'im Terminal', win32: 'in PowerShell' },
    copy: 'Kopieren',
    copied: 'Kopiert',
    help: 'Hilfe zur Installation',
    details: 'Meldung:',
    checking: 'Wird geprüft …',
    retry: 'Erneut prüfen'
  },
  lists: {
    backToGrid: 'Zurück zum Raster',
    grid: 'Raster',
    archive: 'Archiv',
    ended: 'Beendet',
    loadFailed: (error: string) => `Die Sessions ließen sich nicht laden: ${error}`,
    loading: 'Sessions werden geladen …',
    noArchived: 'Keine archivierten Sessions.',
    noEnded: 'Keine beendeten Sessions.'
  }
}

export type SessionDialogsMessages = typeof sessionDialogs
