/** Sandbox-Projekte (ADR 0048). */
const notCreated = 'Das Sandbox-Projekt ließ sich nicht anlegen'
const notKept = 'Das Sandbox-Projekt ließ sich nicht behalten'
const notDeleted = 'Das Sandbox-Projekt ließ sich nicht löschen'

export const sandbox = {
  create: 'Sandbox-Projekt',
  creating: 'Sandbox-Projekt wird angelegt …',
  chip: 'Sandbox',
  unchanged: 'Unverändert',
  changes: (n: number) => (n === 1 ? '1 Änderung' : `${n} Änderungen`),
  /** Git antwortete nicht oder die Markierung fehlt: weder „Unverändert“ noch eine Zahl. */
  changesUnknown: 'Änderungen unbekannt',
  /** Der angezeigte Name: Titel des Fensters, Umschalter und Liste der zuletzt geöffneten Ordner. */
  name: (date: string, time: string) => `Sandbox · ${date} ${time}`,
  /** Die Nachricht des ersten Commits. */
  firstCommit: 'Sandbox-Projekt angelegt',
  failed: {
    'no-git': `${notCreated}: Git fehlt oder ist zu alt.`,
    'no-space': `${notCreated}: Auf dem Laufwerk ist kein Platz mehr.`,
    denied: `${notCreated}: Die Schreibrechte fehlen.`,
    failed: `${notCreated}.`
  },
  /** Verwaiste auf der Startseite (sandbox-projekt/06). */
  orphan: {
    orphaned: 'Verwaist',
    notDeleted: 'Nicht gelöscht',
    /** Der Grund daneben, aus der Zeit des Versuchs (sandbox-projekt/11). */
    notDeletedReason: {
      'not-sandbox': 'War kein Sandbox-Projekt',
      'outside-root': 'Lag nicht im Sandbox-Ordner',
      /** Vielleicht: Auch eine Liste, die sich nicht lesen ließ, hält das Löschen auf. */
      'foreign-writer': 'War vielleicht in Benutzung',
      busy: 'Programm hielt Ordner fest',
      failed: 'Unbekannter Fehler'
    },
    /** Dort arbeitet Fremdes, oder eine Liste ließ sich nicht lesen. */
    outside: 'Vielleicht in Benutzung',
    worktrees: (n: number) => (n === 1 ? '1 Worktree' : `${n} Worktrees`),
    keep: 'Behalten …',
    remove: 'Löschen',
    removeTitle: (name: string) => `„${name}“ löschen?`,
    cancel: 'Abbrechen'
  },
  /** Jederzeit löschen (sandbox-projekt/08). */
  removal: {
    action: 'Sandbox löschen …',
    named: (name: string) => `${name} löschen …`,
    checking: 'Wird geprüft …',
    removing: 'Wird gelöscht …',
    /** Was dort läuft, ließ sich nicht rechtzeitig lesen. */
    workUnknown: 'Sessions unbekannt'
  },
  keepFailed: {
    'not-sandbox': `${notKept}: Es ist kein Sandbox-Projekt mehr.`,
    'outside-root': `${notKept}: Es liegt nicht im Sandbox-Ordner.`,
    'foreign-writer': `${notKept}: Es ist vielleicht noch in Benutzung.`,
    running: `${notKept}: Es ist noch in Benutzung.`,
    busy: `${notKept}: Ein Programm hält den Ordner fest.`,
    exists: `${notKept}: Am gewählten Ort gibt es den Ordner schon.`,
    'invalid-place': `${notKept}: Der gewählte Ort geht nicht.`,
    'no-space': `${notKept}: Auf dem Laufwerk ist kein Platz mehr.`,
    denied: `${notKept}: Die Schreibrechte fehlen.`,
    aborted: `${notKept}: Abgebrochen.`,
    failed: `${notKept}.`
  },
  removeFailed: {
    'not-sandbox': `${notDeleted}: Es ist kein Sandbox-Projekt mehr.`,
    'outside-root': `${notDeleted}: Es liegt nicht im Sandbox-Ordner.`,
    'foreign-writer': `${notDeleted}: Es ist vielleicht noch in Benutzung.`,
    busy: `${notDeleted}: Ein Programm hält den Ordner fest.`,
    failed: `${notDeleted}.`,
    changed: `${notDeleted}: Es hat Änderungen.`,
    running: `${notDeleted}: Es ist noch in Benutzung.`
  },
  /** Behalten, aber nicht ganz: nur, was der Nutzer sonst sucht. */
  keptWithout: {
    recents: (path: string) => `Behalten, fehlt aber in „Zuletzt geöffnet“: ${path}`,
    links: (path: string) => `Behalten, aber Git findet die Worktrees nicht: ${path}`,
    worktrees: (path: string) => `Behalten, aber die Worktrees liegen noch am alten Ort: ${path}`
  },
  /** Die Rückfrage beim Beenden (sandbox-projekt/09). */
  quit: {
    button: 'Beenden',
    stopAndRemove: 'Stoppen und löschen',
    stays: 'Bleibt',
    sessions: (n: number) => (n === 1 ? '1 Session läuft' : `${n} Sessions laufen`),
    terminals: (n: number) => (n === 1 ? '1 Terminal läuft' : `${n} Terminals laufen`),
    choiceOf: (name: string) => `Was mit „${name}“ geschieht`,
    closing: 'Minimap wird beendet',
    moving: 'Wird verschoben …'
  }
}

export type SandboxMessages = typeof sandbox
