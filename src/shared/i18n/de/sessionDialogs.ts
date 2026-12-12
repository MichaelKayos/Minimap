/**
 * Texte: siehe ../index.ts. Abschnitt `sessionDialogs`: Neue Session,
 * Umbenennen, Beenden, Fortsetzen, Hinweis beim Start, Archiv und Beendet.
 */
export const sessionDialogs = {
  closeDialog: 'Dialog schließen',
  cancel: 'Abbrechen',
  newSession: {
    native: {
      failed: 'Die Agenten-Session konnte nicht gespeichert werden.',
      options: 'Optionen',
      kind: 'Session-Art',
      native: 'Agenten-Session',
      terminal: 'Terminal-Session',
      newTerminalSession: 'Neue Terminal-Session',
      preference: 'Bevorzugte Session-Art',
      settings: 'Einstellungen',
      save: 'Speichern',
      nativeDescription:
        'Du arbeitest im Chat mit Codex. Du brauchst Windows x64, Codex CLI 0.175.0 und ein ChatGPT-Konto mit Codex-Zugang.',
      terminalDescription: 'Du arbeitest im Terminal mit Claude Code. Dafür muss Claude Code installiert sein.',
      alternative: 'Du kannst unter „Session-Art“ eine Agenten-Session wählen.',
      chooseFolder: 'Arbeitsordner wählen',
      missingFolder: 'Der gewählte Worktree ist nicht verfügbar. Wähle einen vorhandenen Arbeitsordner.',
      folderUnavailable:
        'Der Arbeitsordner ist nicht verfügbar. Prüfe, ob er noch vorhanden ist, und versuche es erneut.',
      description: 'Die Vorauswahl gilt in allen Fenstern und Ordnern. Beim Start kannst du sie ändern.',
      provider: 'Anbieter',
      codex: 'Codex',
      folder: 'Arbeitsordner',
      model: 'Modell',
      ready: 'Angemeldet',
      checking: 'Verbindung wird geprüft …',
      signIn: 'Im Browser anmelden',
      signingIn: 'Anmeldung im Browser abschließen',
      cancel: 'Anmeldung abbrechen',
      retry: 'Erneut prüfen',
      missing: 'Installiere Codex CLI 0.175.0 und prüfe die Verbindung erneut.',
      unavailable: 'Codex ist nicht erreichbar. Prüfe deine Verbindung oder wähle eine Terminal-Session.',
      quota: 'Das Codex-Kontingent ist ausgeschöpft. Prüfe deinen Tarif oder versuche es später erneut.',
      noAccess: 'Dieses Konto hat keinen Codex-Zugang. Melde dich mit einem anderen Konto an.',
      expired: 'Die Anmeldung ist abgelaufen. Melde dich erneut an.',
      revoked: 'Der Zugriff wurde widerrufen. Melde dich erneut an.',
      login: 'Melde dich mit einem ChatGPT-Konto mit Codex-Zugang an.',
      incompatible:
        'Diese Version von Minimap unterstützt Codex nur unter Windows x64 mit Codex CLI 0.175.0. Du kannst eine Terminal-Session wählen.',
      openSession: 'Session öffnen',
      overviewFailed:
        'Die Session wurde gestartet. Die Übersicht konnte nicht geladen werden. Versuche erneut, die Session zu öffnen.',
      startFailed: 'Die Agenten-Session konnte nicht gestartet werden. Prüfe die Verbindung und versuche es erneut.',
      readOnly: 'Nur lesen',
      busy: 'Belegt',
      resumeFailed: 'Die Session konnte nicht fortgesetzt werden. Prüfe dein Konto und den Arbeitsordner.'
    },
    title: 'Neue Session',
    folder: 'Startordner',
    /** Wo die Session arbeitet (worktree-management/04): kein, ein neuer oder ein vorhandener Worktree. */
    worktree: {
      label: 'Worktree',
      none: 'Keiner',
      new: 'Neuer Worktree',
      existing: 'Vorhanden',
      base: 'Basis',
      branch: 'Branch',
      dirty: 'Offene Änderungen bleiben im Hauptordner',
      /** Warum sich keiner wählen lässt, als Wort. */
      unavailable: {
        'no-git': 'Kein Git',
        'git-too-old': 'Git zu alt',
        'no-repo': 'Kein Repo',
        'no-commits': 'Keine Commits',
        'not-main': 'Kein Hauptordner'
      },
      /** Der Schalter an den Einstiegen (worktree-management/05), mit dem Namen eines vorausgewählten Worktrees. */
      switchNamed: (name: string) => `Worktree ${name}`,
      /** Dazu sein Zustand wie im Reiter (worktree-management/20): der volle zugängliche Name. */
      switchNamedState: (name: string, state: string) => `Worktree ${name} · ${state}`,
      /** Ein neuer Worktree ließ sich für den Start nicht vorbereiten: das Wort, warum. */
      newFailed: (reason: string) => `Kein neuer Worktree: ${reason}`,
      /** Kein freier Name oder kein nutzbarer Ort für einen neuen Worktree. */
      noName: 'kein freier Name oder Ort',
      /** Rückfrage, wenn im gewählten Worktree schon eine Session läuft (Q12). */
      busy: {
        title: (name: string) => `In ${name} läuft schon eine Session`,
        session: 'Session',
        open: 'Zur Session wechseln',
        here: 'Trotzdem hier starten',
        newWorktree: 'Neuen Worktree'
      }
    },
    model: 'Modell',
    effort: 'Aufwand (Effort)',
    permissionMode: 'Berechtigungsmodus',
    /**
     * Die Wahl ohne Schalter; mit dem Namen dessen, was dann aus den
     * Claude-Einstellungen gilt (U11).
     */
    standard: (current: string | undefined) => (current ? `Standard (aktuell ${current})` : 'Standard'),
    bypassWarning: 'ohne jede Rückfrage',
    /** Je Modus ein Name und eine Zeile, was er tut. Der Wert für `claude` steht daneben. */
    permissionModes: {
      manual: { name: 'Nachfragen', explanation: 'Fragt vor jeder Änderung an Dateien und vor Befehlen.' },
      acceptEdits: { name: 'Änderungen annehmen', explanation: 'Ändert Dateien ohne Rückfrage, fragt vor Befehlen.' },
      plan: { name: 'Nur planen', explanation: 'Liest und schlägt vor, ändert nichts.' },
      auto: {
        name: 'Automatisch',
        explanation: 'Entscheidet selbst, was ohne Rückfrage geht, und fragt bei Riskantem.'
      },
      dontAsk: { name: 'Nicht fragen', explanation: 'Fragt nie. Was nicht vorher erlaubt ist, lässt es.' },
      bypassPermissions: { name: 'Alles erlauben', explanation: 'Tut alles ohne jede Rückfrage, auch Riskantes.' }
    },
    /** Weicht die gemerkte Wahl vom Standard ab: zurück auf „Standard“. */
    reset: 'Zurücksetzen',
    resetHint: 'Gemerkte Wahl für den Schnellstart vergessen',
    name: 'Name',
    prompt: 'Erste Nachricht',
    optional: '(optional)',
    /** Feld „Verknüpfen mit“ (sessions/60): Ticket oder Feature, an das die neue Session kommt. */
    link: 'Verknüpfen mit',
    noLink: 'Nichts',
    linkHits: 'Tickets und Features',
    clearLink: 'Verknüpfung entfernen',
    /** Mit Ticket-Vorgabe eingeklappt: eine Zeile mit je Einstellung Name und Wahl, die sich aufklappen lässt. */
    summaryLabels: { model: 'Modell', effort: 'Aufwand', permissionMode: 'Rechte' },
    standardShort: 'Standard',
    change: 'ändern',
    collapse: 'einklappen',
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
    title: 'Claude Code ist nicht bereit',
    /** Was ohne Claude Code geht und was nicht (app-rahmen/32). */
    intro:
      'Sessions starten und fortsetzen geht erst, wenn Claude Code bereit ist. Projekte, Explorer und Dateien gehen weiter.',
    close: 'Schließen',
    /** `shell` aus `shell` unten, je Plattform. */
    install: (shell: string) => `Installieren mit diesem Befehl ${shell}:`,
    update: (shell: string) => `Aktualisieren mit diesem Befehl ${shell}:`,
    shell: { darwin: 'im Terminal', win32: 'in PowerShell', linux: 'im Terminal' },
    copy: 'Kopieren',
    copied: 'Kopiert',
    help: 'Hilfe zur Installation',
    details: 'Meldung:',
    checking: 'Wird geprüft …',
    retry: 'Erneut prüfen'
  },
  lists: {
    backToGrid: 'Zurück zu den Sessions',
    grid: 'Sessions',
    archive: 'Archiv',
    ended: 'Beendet',
    loadFailed: (error: string) => `Die Sessions ließen sich nicht laden: ${error}`,
    loading: 'Sessions werden geladen …',
    noArchived: 'Keine archivierten Sessions.',
    /** Tooltip eines Eintrags im Archiv (app-rahmen/21, F19). */
    openReading: 'In der Leseansicht öffnen',
    noEnded: 'Keine beendeten Sessions.'
  }
}

export type SessionDialogsMessages = typeof sessionDialogs
