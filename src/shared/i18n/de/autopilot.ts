/**
 * Knopf und Dialog „Autopilot“ (always-on-agents/08, Spec Q19, Q20, Q31–Q37,
 * Q39). „Autopilot“ heißt in beiden Sprachen so (Q19); „Wächter“ und
 * „Orchestrator“ stehen nur im Glossar und im Code. Die Wörter der Läufe
 * stehen in `status.autopilotRun`.
 */
import { callRefusals } from './call-refusals'
import type { StartCause } from '../../autopilot/unattended-start'

export const autopilot = {
  name: 'Autopilot',
  pr: {
    settings: 'PR-Schritte und Grenzen',
    project: 'Projekt',
    context: 'Arbeitsstand',
    pr: 'Pull Request',
    scope: 'Gültig für',
    save: 'Speichern',
    reset: 'Vorgabe übernehmen',
    draft: 'Lokalen Draft prüfen',
    description: 'Beschreibung ergänzen',
    request: 'Prüfanfrage entwerfen',
    agentReview: 'Unabhängiges Agenten-Review',
    prepare: 'Auftrag im Composer vorbereiten',
    instructions: {
      draft:
        'Prüfe den vorhandenen lokalen Draft auf Titel, Basis und Umfang. Bestehende PRs wiederverwenden, keinen weiteren Draft erzeugen.',
      description:
        'Entwirf eine Ergänzung der PR-Beschreibung aus den zugeordneten Tickets. Behalte manuelle Inhalte vollständig bei.',
      request: 'Formuliere eine Prüfanfrage mit Ziel, Prüfwegen und offenen Punkten. Gib sie nur als Entwurf aus.',
      agentReview:
        'Prüfe die Änderungen unabhängig anhand der Anforderungen. Benenne Abweichungen und Nachweise je Ticket. Ändere keine Dateien.',
      review: 'Prüfe den Stand gegen die Definition of Done und liste die fehlenden Nachweise für den Review.',
      private: 'Nur lokal auswerten. Kein Push, keine Veröffentlichung, keine Freigabe und kein Merge.'
    },
    saved: 'PR-Einstellungen gespeichert',
    inherited: 'Geerbt',
    headless: 'Autopilot ohne Fenster aktiv',
    reviewLimit: 'Prüflimit erreicht',
    accountLimit: 'Limit des Kontos erreicht',
    expired: 'Startfenster abgelaufen',
    parallel: 'Maximale gleichzeitige Starts',
    startMinutes: 'Startfenster in Minuten',
    unlinked: 'Session gestartet, Zuordnung prüfen',
    preview: 'Übernahme prüfen',
    single: 'Ticket freigeben',
    start: 'Auswahl starten',
    manual: 'Manuell',
    assisted: 'Assistiert',
    automatic: 'Automatisch',
    review: 'Bis zur Prüfung',
    mode: 'Betriebsart',
    empty: 'Keine Tickets zugeordnet',
    free: 'Freie Plätze',
    held: 'Nicht abholbar',
    started: 'Gestartet',
    failed: 'Start fehlgeschlagen',
    previewOnly: 'Nur Vorschau, kein Start',
    unavailable: 'Übergabe nicht verfügbar',
    wrongBranch: 'PR-Branch oder Arbeitskopie nicht verfügbar',
    inactive: 'Arbeitsstand fehlt oder ist nicht aktiv',
    busy: 'Ordner-Autopilot aktiv oder Git beschäftigt',
    stale: 'Stand geändert. Auswahl erneut prüfen.',
    blocked: 'PR oder Ticket blockiert',
    capacity: 'Nicht genügend freie Plätze',
    separation: 'Prüfung und Merge bleiben getrennte Entscheidungen'
  },
  headlessNote: (marker: string) =>
    'Du arbeitest ohne Fenster. Bei einer offenen Frage warte nicht. Schreibe im Ticket unter ## Comments eine neue Zeile mit ' +
    marker +
    ' und der Frage. Committe und pushe, öffne oder ergänze den Draft-PR mit der Frage und beende den Lauf.',
  pullNote: (number: number, branch: string) =>
    `Dieses Ticket gehört zum bestehenden Pull Request #${number}. Lege keinen eigenen Branch und keinen eigenen Pull Request an, auch wenn oben etwas anderes steht. Committe alles und pushe nur mit \`git push origin HEAD:refs/heads/${branch}\`, nie mit --force. Nimmt GitHub den Push nicht an, führe \`git fetch origin\` und \`git merge origin/${branch}\` aus und pushe erneut. Sieh vor dem Ende mit \`git status\` und \`git log origin/${branch}..HEAD\` nach, dass keine neue Datei und kein Commit fehlt, auch kein älterer; ist das Ticket schon gebaut, genügt das. Bearbeite nur dieses Ticket. Musst du etwas fragen, nenne direkt unter der Frage zwei bis vier Antworten, je Zeile \`- <Antwort>\`, hinter der empfohlenen „(Empfohlen)“.`,
  questionNote: (marker: string) =>
    'Kannst du ohne den Nutzer nicht weiter, warte nicht. Schreibe im Ticket unter ## Comments eine neue Zeile mit ' +
    marker +
    ' und der Frage und beende deinen Zug. Die Antwort kommt als nächste Nachricht.',
  remoteClaim: 'Auf anderem Rechner',
  runningHeadless: 'läuft ohne Fenster',
  syncProblem: { offline: 'offline', dirty: 'ungespeicherte Änderungen', diverged: 'auseinandergelaufen' },
  /** Der Schalter als Wort: im Knopf „Autopilot aus“, im Untertitel „aus“ bzw. „an“. */
  off: 'aus',
  on: 'an',
  /** Ein Fehlerzustand (Q14, Q34): rot. */
  paused: 'angehalten',
  /** Warum er angehalten hat, im Untertitel: „angehalten · 3 Starts gescheitert“. */
  cleaned: 'Worktree entfernt',
  /** Das Konto ist am Limit (mehrere-konten/10); `limit` ist „Limit bis 14:00“ oder „Limit erreicht“. */
  waitingLimit: (limit: string) => `wartet · ${limit}`,
  waitingReview: (count: number) => `wartet auf Prüfung (${count})`,
  pausedReason: {
    'start-failures': (count: number) => `${count} Starts gescheitert`,
    'limit-stops': (count: number) => `${count} Läufe an Grenze gestoppt`
  },
  /** Die belegten Plätze (Q8, Q32): „1 von 1 läuft“. */
  running: (running: number, concurrency: number) => `${running} von ${concurrency} läuft`,
  /** Was in der Auslöserspalte wartet (Q32): „7 in Ready“, leer „Ready leer“. */
  inColumn: (count: number, column: string) => `${count} in ${column}`,
  columnEmpty: (column: string) => `${column} leer`,
  /** Es gilt keine Auslöserspalte (`triggerColumn`): Der Wächter holt nichts. */
  noColumn: {
    'no-target': 'ohne Zielspalte',
    'no-fallback': 'ohne Auslöserspalte'
  },
  tickets: {
    stuck: 'Hängengeblieben',
    working: 'In Arbeit',
    assigned: 'Session zugeordnet',
    next: (column: string) => `Als Nächstes aus ${column}`,
    blocked: 'Blockiert',
    recent: 'Letzte Läufe',
    /** Beginn und Ende eines Laufs (Q80): „10:20–10:21“, „gestern 17:40–18:55“. */
    span: (start: string, end: string) => `${start}–${end}`,
    none: 'Keine.',
    /** Ein Ticket, dessen Start gerade läuft. */
    starting: 'startet',
    /** Unter „In Arbeit“ statt einer Zeit, nur für ein frisch abgeholtes Ticket (Q45). */
    fresh: 'gerade',
    /** Unter „In Arbeit“: ein Lauf über der Zeitgrenze, dessen Stopp scheiterte, mit Grund (laufgrenzen/05). */
    stopFailed: (reason: string) => `Grenze erreicht · Stopp gescheitert · ${reason}`,
    stopReasons: {
      busy: 'Session beschäftigt',
      elsewhere: 'nicht im Hintergrund',
      'cli-failed': 'Claude meldet Fehler',
      'path-unsupported': 'von hier nicht möglich',
      unexpected: 'Grund unbekannt'
    },
    /** Ein Ticket der Auslöserspalte, dessen Worktree fehlt (Q37): rot, wie im Reiter „Worktrees“. */
    worktreeMissing: 'Worktree fehlt',
    /** Am Ticket, dessen Lauf auf eine Rückfrage wartet (agent-inbox/13). */
    toQuestion: 'Zur Frage',
    output: 'Ausgabe',
    retry: 'Erneut starten',
    retrying: 'Startet …',
    /**
     * „Erneut starten“ versuchte keinen Start (`RefusalWord`). `workflow` und `journal` auch unter „Als Nächstes“ und
     * am Pull Request: Der Autopilot holt das Ticket erst, wenn der Workflow-Lauf endet (workflows/28).
     */
    refused: {
      starting: 'startet schon',
      'no-window': 'kein Fenster offen',
      working: 'Session arbeitet',
      unknown: 'Status unbekannt',
      diverged: 'auseinandergelaufen',
      'worktree-missing': 'Worktree fehlt',
      workflow: 'Workflow hält das Ticket',
      journal: 'Laufjournal der Workflows nicht lesbar'
    },
    /**
     * Die Ursache eines gescheiterten Starts (`StartCause`, Q78), neben
     * „Vorbereitung gescheitert“ bzw. „Start gescheitert“; bei `worktree-failed`
     * mit Grund von Git steht dessen Wort (`failures.newSession.worktreeReasons`).
     */
    causes: {
      'ticket-unreadable': 'Ticket nicht lesbar',
      'wrong-type': 'weder Aufgabe noch Bug',
      'no-template': 'keine passende Vorlage',
      'no-move': 'Ticket rückt nicht weiter',
      'worktree-missing': 'Worktree fehlt',
      'worktree-unavailable': 'kein Worktree möglich',
      'worktree-failed': 'Worktree nicht angelegt',
      'prepare-failed': 'Einrichten scheiterte',
      'setup-approval': 'Befehle nicht zugelassen',
      'ticket-copy-failed': 'Ticket nicht im Worktree',
      'start-failed': 'Claude startete nicht',
      'checkout-busy': 'Arbeitskopie belegt oder nicht verfügbar. Nach der Freigabe erneut starten.',
      'workspace-trust': 'Ordner nicht vertraut',
      'not-found': 'Session nicht gefunden',
      ...callRefusals,
      'signed-out': 'Abgemeldet',
      'rate-limited': 'Limit erreicht',
      'link-failed': 'Eintrag ins Ticket gescheitert'
    } satisfies Record<StartCause, string>,
    open: 'Öffnen',
    bug: 'Bug',
    blockedBy: (blockers: string) => `blockiert durch ${blockers}`
  },
  /** Die Zeilen des Abschnitts Autopilot der Seite Einstellungen (app-rahmen/89). */
  settings: {
    pick: 'Abholen',
    column: 'Aus Spalte',
    concurrency: 'Gleichzeitig',
    timeLimit: 'Zeitgrenze je Lauf',
    minutes: (count: number) => `${count} Minuten`,
    features: 'Features',
    all: 'Alle',
    picked: 'Ausgewählte',
    search: 'Features suchen',
    pickedCount: (count: number) => `${count} ausgewählt`,
    epic: 'Epic',
    noEpic: 'Ohne Epic',
    noMatch: 'Kein Feature passt.',
    templates: 'Vorlagen',
    task: 'Aufgabe',
    bug: 'Bug',
    session: 'Session',
    model: 'Modell',
    effort: 'Aufwand (Effort)',
    permissionMode: 'Berechtigungsmodus',
    standard: 'Standard',
    /**
     * Der Abschnitt Autopilot der Einstellungen lehnt die Vorlage ab und schreibt nicht (Q76, `TargetRefusal`);
     * `column`: die Auslöserspalte.
     */
    targetRefused: {
      agent: () => 'Vorlage passt nicht zum Claude-Terminal, Modell oder Aufwand',
      stays: (column: string) => `bleibt in ${column}`,
      before: (column: string) => `Ziel links von ${column}`
    }
  },
  actions: {
    switchOn: 'Einschalten',
    switchOff: 'Ausschalten',
    resume: 'Fortsetzen',
    close: 'Schließen',
    /** Im Kopf des Dialogs: öffnet die Seite Einstellungen beim Abschnitt Autopilot (app-rahmen/89). */
    settings: 'Einstellungen'
  },
  failed: (error: string) => `Das ging nicht: ${error}`
}

export type AutopilotMessages = typeof autopilot
