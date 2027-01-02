/**
 * Texte: siehe ../index.ts. Abschnitt `sessionDialogs`: Neue Session,
 * Umbenennen, Beenden, Fortsetzen, Hinweis beim Start, Archiv und Beendet.
 */
export const sessionDialogs = {
  closeDialog: 'Dialog schließen',
  cancel: 'Abbrechen',
  /** Die Rollenwahl in „Neue Session“ und im nativen Team (erweiterungen/26). */
  agentRole: 'Agentenrolle',
  noAgentRole: 'Ohne vorgegebene Rolle',
  roleDetails: 'Vollständige Rollenanweisung',
  cloud: {
    recent: {
      codex: 'Letzte Codex-Aufträge in diesem Fenster',
      claude: 'Letzte Claude-Sessions in diesem Fenster',
      pick: (target: string) => `Ins Eingabefeld übernehmen: ${target}`,
      copy: 'Kopieren',
      copied: 'Kopiert',
      copyFailed: 'Kopieren fehlgeschlagen. Versuche es erneut.',
      forget: (target: string) => `${target} aus der Liste entfernen`
    },
    'permission-required': 'Dieses Projekt erlaubt den Anbieter oder das Konto nicht.',
    'no-folder': 'Der Startordner fehlt.',
    'no-environment': 'Kein Projekt geöffnet.',
    title: 'Cloud-Session',
    action: 'Anbieter und Aktion',
    codexStart: 'Codex Cloud · Neuer Auftrag',
    codexStatus: 'Codex Cloud · Status abrufen',
    codexDiff: 'Codex Cloud · Änderungen anzeigen',
    claudeStart: 'Claude Code im Web · Neuer Auftrag',
    claudeAttach: 'Claude Code im Web · Verbinden',
    environment: 'Kennung der Codex-Umgebung',
    branch: 'Branch im entfernten Repository',
    task: 'Kennung des Codex-Auftrags',
    url: 'Kennung oder Webadresse der Claude-Session',
    prompt: 'Auftrag für die Cloud',
    visibility:
      'Der Auftragstext kann in der Prozessliste dieses Rechners sichtbar sein. Gib keine Zugangsdaten oder vertraulichen Inhalte ein.',
    transfer: 'Die CLI verwendet ihr Standardkonto. Prüfe vor dem Senden Konto, Tarif und Projektfreigabe.',
    instructions: {
      'codex-start':
        'Codex verwendet den veröffentlichten Branch. Lokale Änderungen fehlen dort. Bewahre die Auftragskennung aus dem Terminal auf.',
      'codex-status':
        'Die Auftragskennung steht in der Terminalausgabe des Codex-Starts. Den Status siehst du im Terminal.',
      'codex-diff':
        'Gib die Kennung aus der Terminalausgabe des Codex-Starts ein. Der Vergleich ändert keine lokalen Dateien.',
      'claude-start': 'Claude startet den Auftrag im Web. Prüfe dort, ob er angekommen ist.',
      'claude-attach': 'Kopiere die Adresse aus Claude Code im Web oder gib die Session-Kennung ein.'
    },
    invalid: {
      environment: 'Gib die Kennung der Codex-Umgebung ein. Leerzeichen sind nicht erlaubt.',
      branch: 'Gib einen gültigen Git-Branch an, zum Beispiel main oder arbeit/123.',
      task: 'Gib nur die Codex-Auftragskennung ein, zum Beispiel task_123.',
      url: 'Verwende session_…, cse_… oder eine Adresse auf https://claude.ai/code/ ohne Zusätze.',
      'codex-start': 'Prüfe den Auftrag auf Steuerzeichen und die Länge von höchstens 12.000 Zeichen.',
      'claude-start':
        'Gib einen Auftrag mit höchstens 12.000 Zeichen ein. Für eine Session-Kennung oder Adresse wähle „Verbinden“.'
    },
    run: {
      'codex-start': 'An Codex senden',
      'codex-status': 'Status abrufen',
      'codex-diff': 'Änderungen anzeigen',
      'claude-start': 'An Claude senden',
      'claude-attach': 'Mit Claude verbinden'
    },
    pending: 'Terminal wird geöffnet …',
    cancelled: 'Ordnerwahl abgebrochen. Du kannst einen anderen Ordner wählen.',
    unavailable: 'Cloud-Aufruf nicht verfügbar. Prüfe die Installation und Anmeldung der CLI.',
    unknown: 'Die Übergabe ist unklar. Prüfe die Webapp, bevor du den Auftrag erneut sendest.'
  },
  newSession: {
    unsupportedStudio: 'Studio-Rückmeldungen benötigen eine Claude-Code-Session im Hintergrundterminal.',
    native: {
      failed: 'Die Agenten-Session konnte nicht gespeichert werden.',
      options: 'Optionen',
      kind: 'Session-Art',
      native: 'Agenten-Session',
      terminal: 'Terminal-Session',
      newTerminalSession: 'Neue Terminal-Session',
      preference: 'Bevorzugte Session-Art',
      settings: 'Einstellungen',
      alternative: 'Du kannst unter „Session-Art“ eine Agenten-Session wählen.',
      chooseFolder: 'Arbeitsordner wählen',
      missingFolder: 'Der gewählte Worktree ist nicht verfügbar. Wähle einen vorhandenen Arbeitsordner.',
      folderUnavailable:
        'Der Arbeitsordner ist nicht verfügbar. Prüfe, ob er noch vorhanden ist, und versuche es erneut.',
      description: 'Die Vorauswahl gilt in allen Fenstern und Ordnern. Beim Start kannst du sie ändern.',
      provider: 'Anbieter',
      codex: 'Codex',
      claude: {
        name: 'Claude Code',
        billing:
          'Claude Code verwendet die Anmeldung des Kontos, ob Abo oder API-Zugang. Abgerechnet wird über das gewählte Konto. Die Session startet mit „Nur lesen“. Im Chat kannst du Dateiänderungen einzeln freigeben und Anfragen für Shell-Befehle separat einschalten.',
        ready: 'Claude Code ist bereit.',
        signingIn: 'Schließe die Anmeldung in Claude Code ab und prüfe erneut.',
        login: 'Melde das Konto an und prüfe erneut.',
        missing: 'Installiere die Claude Code CLI und prüfe erneut.',
        incompatible:
          'Diese Claude Code CLI unterstützt die Agenten-Session nicht. Prüfe, ob ein Update verfügbar ist.',
        unavailable: 'Prüfe, ob Claude Code im Terminal startet, und versuche es erneut.',
        quota: 'Das Nutzungslimit ist erreicht. Wähle ein anderes Konto oder warte.'
      },
      folder: 'Arbeitsordner',
      model: 'Modell',
      /** Die Regeln des Ordners erlauben den Anbieter hier nicht (`permission-required`, ollama-integration/08). */
      notPermitted: 'Für diesen Ordner nicht freigegeben',
      /** Die Freigabe verweigert den Start, weil Git fehlt oder zu alt ist: Zustand und nötige Version. */
      gitRequired: (state: string, minimum: string) => `${state} · erforderlich ab ${minimum}`,
      ready: 'Angemeldet',
      checking: 'Verbindung wird geprüft …',
      signIn: 'Im Browser anmelden',
      signingIn: 'Anmeldung im Browser abschließen',
      cancel: 'Anmeldung abbrechen',
      retry: 'Erneut prüfen',
      missing: 'Installiere die Codex CLI und prüfe die Verbindung erneut.',
      unavailable: 'Codex ist nicht erreichbar. Prüfe deine Verbindung oder wähle eine Terminal-Session.',
      quota: 'Das Codex-Kontingent ist ausgeschöpft. Prüfe deinen Tarif oder versuche es später erneut.',
      serverConflict: 'Der Eintrag „minimap“ in .codex/config.toml verhindert den Start.',
      noAccess: 'Dieses Konto hat keinen Codex-Zugang. Melde dich mit einem anderen Konto an.',
      expired: 'Die Anmeldung ist abgelaufen. Melde dich erneut an.',
      revoked: 'Der Zugriff wurde widerrufen. Melde dich erneut an.',
      login: 'Melde dich mit einem ChatGPT-Konto mit Codex-Zugang an.',
      incompatible:
        'Codex-Chat benötigt Windows x64 und ein kompatibles App-Server-Protokoll. Prüfe die Installation unter Anbieter → Lokale Diagnose.',
      openSession: 'Session öffnen',
      overviewFailed:
        'Die Session wurde gestartet. Die Übersicht konnte nicht geladen werden. Versuche erneut, die Session zu öffnen.',
      startFailed: 'Die Agenten-Session konnte nicht gestartet werden. Prüfe die Verbindung und versuche es erneut.',
      readOnly: 'Nur lesen',
      busy: 'Belegt',
      /** Ein anderer Schreiber hält den Ordner: Der Start wurde abgelehnt. */
      folderBusy: 'Arbeitsordner belegt',
      resumeFailed: 'Die Session konnte nicht fortgesetzt werden. Prüfe dein Konto und den Arbeitsordner.'
    },
    /** Ollama im Dialog (ollama-integration/08): Zustand als Wort (G19), Modell mit Fähigkeit (G6), Denken (G20). */
    ollama: {
      model: 'Modell',
      think: 'Denken',
      states: {
        missing: 'Nicht installiert',
        stopped: 'Läuft nicht',
        empty: 'Keine Modelle',
        unreadable: 'Modelle nicht lesbar',
        'no-tools': 'Kein Modell mit Werkzeugen',
        ready: 'Bereit'
      },
      abilities: { tools: 'Werkzeuge', chatOnly: 'Nur Chat', cloud: 'Cloud' },
      context: (tokens: string) => `Kontext ${tokens}`,
      copy: 'Kopieren',
      copied: 'Kopiert',
      recheck: 'Erneut prüfen',
      install: 'ollama.com/download'
    },
    title: 'Neue Session',
    folder: 'Startordner',
    /** Wo die Session arbeitet (worktree-management/04): kein, ein neuer oder ein vorhandener Worktree. */
    chatWorktree: {
      create: 'Worktree anlegen',
      creating: 'Worktree wird angelegt und vorbereitet …',
      stop: 'Vorbereitung abbrechen',
      back: 'Anderen Ordner wählen',
      prepare: 'Vorbereitung erneut versuchen',
      approve: 'Vorbereitung zulassen und ausführen',
      use: 'Ohne Vorbereitung verwenden',
      setup: 'Prüfe die Befehle, bevor du sie für dieses Projekt zulässt.',
      failure: 'Prüfe die Worktree-Liste vor einem neuen Versuch. Es wurde kein Chat gestartet.',
      missing: 'Das Ticket konnte nicht kopiert werden. Prüfe den Auftrag vor dem Start.',
      ready: 'Diesen Worktree verwenden'
    },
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
      /** Laufende Sessions im Ordner, neben seinem Namen in der Wahl (ADR 0024). */
      active: (count: number) => `${count} aktiv`
    },
    provider: 'Anbieter',
    model: 'Modell',
    effort: 'Aufwand (Effort)',
    permissionMode: 'Berechtigungsmodus',
    providerStates: {
      ready: 'bereit',
      checking: 'wird geprüft',
      'signed-out': 'Anmeldung nötig',
      unavailable: 'nicht installiert'
    },
    providerHints: {
      claude: {
        'signed-out': 'Melde dich in Claude Code an, um eine Claude-Session zu starten.',
        unavailable:
          'Claude Code CLI ist nicht installiert. Du kannst trotzdem mit einem anderen verfügbaren Anbieter starten.'
      },
      gemini: {
        'signed-out': 'Führe im Terminal „agy login“ aus, um eine Gemini-Session zu starten.',
        unavailable:
          'Antigravity CLI (agy) ist nicht installiert. Du kannst trotzdem mit einem anderen verfügbaren Anbieter starten.'
      }
    },
    geminiModes: {
      auto: { name: 'Automatisch' },
      'accept-edits': { name: 'Änderungen annehmen' },
      plan: { name: 'Nur planen' }
    },
    /**
     * Die Wahl ohne Schalter; mit dem Namen dessen, was dann aus den
     * Claude-Einstellungen gilt (U11).
     */
    standard: (current: string | undefined) => (current ? `Standard (aktuell ${current})` : 'Standard'),
    bypassWarning: 'ohne jede Rückfrage',
    /** Je Modus ein Name. Der Wert für `claude` steht daneben. */
    permissionModes: {
      manual: { name: 'Nachfragen' },
      acceptEdits: { name: 'Änderungen annehmen' },
      plan: { name: 'Nur planen' },
      auto: { name: 'Automatisch' },
      dontAsk: { name: 'Nicht fragen' },
      bypassPermissions: { name: 'Alles erlauben' }
    },
    /** Weicht die gemerkte Wahl vom Standard ab: zurück auf „Standard“. */
    reset: 'Zurücksetzen',
    resetHint: 'Gemerkte Wahl für den Schnellstart vergessen',
    name: 'Name',
    prompt: 'Erste Nachricht',
    optional: '(optional)',
    /** Feld „Verknüpfen mit“ (sessions/60): Ticket oder Feature, an das die neue Session kommt. */
    link: 'Verknüpfen mit',
    /** Arbeitsstand-Zugang über lokales MCP für diesen Start (M15, Ticket 69). */
    workContexts: 'Arbeitsstand-Zugang',
    noLink: 'Nichts',
    linkHits: 'Tickets und Features',
    clearLink: 'Verknüpfung entfernen',
    /** Mit Ticket-Vorgabe eingeklappt: eine Zeile mit je Einstellung Name und Wahl, die sich aufklappen lässt. */
    summaryLabels: {
      provider: 'Anbieter',
      model: 'Modell',
      effort: 'Aufwand',
      permissionMode: 'Rechte'
    },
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
