import { branchKept, removalFailed } from './worktree-removal'

/** Startseite und Aufbau einer Session. */
export const start = {
  title: 'Startseite',
  /** Unter dem Titel, für den ersten Start (L8, U4). */
  intro: 'Minimap zeigt alle Sessions von Claude Code in einem Ordner. Öffne einen Ordner, um zu beginnen.',
  draftProject: 'Projekt für den Auftrag',
  chooseProject: 'Ordner auswählen …',
  draftHint: 'Der Auftrag wird im Projekt geöffnet. Dort kannst du ihn bearbeiten und die Session starten.',
  draftBusy: 'Im Projekt liegt bereits ein Auftrag. Dein Text bleibt hier erhalten.',
  draftFailed: 'Der Auftrag konnte nicht übergeben werden. Prüfe den Ordner und versuche es erneut.',
  openFolder: 'Ordner öffnen',
  recent: 'Zuletzt geöffnet',
  listFailed: (error: string) => `Die Liste ließ sich nicht laden: ${error}`,
  noEnvironments: 'Noch kein Ordner geöffnet.',
  /** Unter „Noch kein Ordner geöffnet.“: was hier erscheint und wie man dahin kommt. */
  emptyHint: (shortcut: string) =>
    `Öffne einen Projektordner mit „Ordner öffnen“ oder ${shortcut}. Er steht dann hier, mit der Zahl seiner Sessions und ihrem Status.`,
  retry: 'Erneut versuchen',
  /** Neben „Zuletzt geöffnet“, nur wenn eine Session in einem der Ordner dich braucht. */
  needYou: (count: number) => (count === 1 ? '1 Ordner braucht dich' : `${count} Ordner brauchen dich`),
  openFailed: (error: string) => `Der Ordner ließ sich nicht öffnen: ${error}`,
  forgetFailed: (error: string) => `Der Ordner ließ sich nicht aus der Liste entfernen: ${error}`,
  restoreFailed: (error: string) => `Der Ordner ließ sich nicht zurückholen: ${error}`,
  loadingEnvironments: 'Ordner werden geladen …',
  sessionCount: (count: number) => (count === 1 ? '1 Session' : `${count} Sessions`),
  forget: 'Aus der Liste entfernen',
  forgetNamed: (name: string) => `${name} aus der Liste entfernen`,
  missing: 'Ordner nicht gefunden',
  forgotten: (name: string) => `${name} aus der Liste entfernt.`,
  undo: 'Rückgängig',
  opening: 'Ordner wird geöffnet …',
  overviewFailed: 'Die Session-Übersicht konnte nicht aktualisiert werden.',
  steps: {
    label: 'Aufbau der Session',
    // Jeder Schritt in drei Formen: laufend, fertig, gescheitert.
    worktree: {
      running: 'Worktree wird angelegt',
      done: 'Worktree angelegt',
      failed: 'Worktree konnte nicht angelegt werden'
    },
    copying: {
      running: 'Dateien werden kopiert',
      done: 'Dateien kopiert',
      failed: 'Dateien konnten nicht kopiert werden',
      // Nichts traf .worktreeinclude (worktree-management/25).
      nothing: 'Nichts zu kopieren',
      /** Die Datei des Tickets ließ sich nicht kopieren (worktree-management/25). */
      notCopied: (file: string) => `Nicht kopiert: ${file}`
    },
    setup: {
      running: 'Worktree wird vorbereitet',
      done: 'Worktree vorbereitet',
      failed: 'Worktree konnte nicht vorbereitet werden'
    },
    // Vor der ersten Vorbereitung: Die Befehle aus dem Repository warten auf Zustimmung (Q34).
    setupAsking: 'Befehle der Vorbereitung ausführen?',
    setupDeclined: 'Ohne Vorbereitung gestartet',
    // Anlegen scheiterte, der Worktree steht aber halb (worktree-management/17).
    worktreeIncomplete: 'Worktree unvollständig',
    removeIncomplete: 'Entfernen',
    recreate: 'Erneut anlegen',
    gitMessage: 'Meldung von Git',
    /** Warum der halb angelegte Worktree blieb (worktree-management/17, Q42). */
    discardFailed: {
      ...removalFailed,
      'not-incomplete': 'Der Worktree stammt nicht aus diesem Start. Nichts wurde entfernt.',
      used: 'Darin lief schon etwas. Nichts wurde entfernt.',
      ahead: 'Der Branch hat eigene Commits. Nichts wurde entfernt.',
      'branch-kept': branchKept
    },
    /** Abgebrochen am laufenden Schritt (worktree-management/19). */
    cancelled: {
      worktree: 'Anlegen abgebrochen',
      copying: 'Kopieren abgebrochen',
      setup: 'Vorbereitung abgebrochen'
    },
    /** Über den Befehlen der Rückfrage: woher sie kommen, `package-lock.json → npm ci` (worktree-management/19). */
    setupFrom: (file: string, command: string) => `${file} → ${command}`,
    runSetup: 'Ausführen',
    withoutSetup: 'Ohne Vorbereitung starten',
    output: 'Ausgabe',
    startAnyway: 'Trotzdem starten',
    cancel: 'Abbrechen',
    folder: {
      running: 'Startordner wird geprüft',
      done: 'Startordner geprüft',
      failed: 'Startordner konnte nicht geprüft werden'
    },
    started: {
      running: 'Session wird gestartet',
      done: 'Session gestartet',
      failed: 'Session konnte nicht gestartet werden'
    },
    found: { running: 'Session wird gesucht', done: 'Session gefunden', failed: 'Session wurde nicht gefunden' },
    connecting: {
      running: 'Terminal wird verbunden',
      done: 'Terminal verbunden',
      failed: 'Terminal konnte nicht verbunden werden'
    },
    drawing: { running: 'Claude Code wird geladen', done: 'Bereit', failed: 'Claude Code konnte nicht geladen werden' },
    waking: 'Session wird geweckt',
    service: 'Hintergrund-Dienst startet',
    typed: 'Schon getippt',
    slow: 'Das dauert länger als üblich.',
    confirmTitle: 'In Minimap bestätigen',
    confirmText:
      'Minimap startet die Session noch einmal in einem Terminal hier im Fenster. Dort fragt Claude Code selbst nach, etwa ob du dem Ordner vertraust oder ohne jede Rückfrage arbeiten willst. Entscheide dort; die Session startet danach von selbst.',
    retry: 'Erneut versuchen',
    // Für Bildschirmleser: der Zustand vor dem Text des Schritts, und der Abschluss.
    state: {
      open: 'offen',
      running: 'läuft',
      done: 'erledigt',
      failed: 'gescheitert',
      skipped: 'gescheitert, übergangen',
      asking: 'wartet auf dich',
      declined: 'übergangen',
      incomplete: 'unvollständig',
      cancelled: 'abgebrochen'
    },
    ready: 'Session bereit'
  }
}

export type StartMessages = typeof start
