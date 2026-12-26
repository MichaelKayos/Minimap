import { remoteAgents } from './remote-agents'
import { remoteImages } from './remote-images'
import { remoteProjects } from './remote-projects'
import { remoteInbox } from './remote-inbox'
import { sessionStart } from './session-start'

export const remote = {
  tool: 'Werkzeug',
  notification: 'Minimap braucht deine Aufmerksamkeit.',
  notifications: 'Benachrichtigen',
  /** Der Schalter dazu: Ohne offene Seite kommt nichts. */
  whileOpen: 'Bei offener Seite',
  notAllowed: 'Im Browser nicht erlaubt',
  reconnecting: 'Verbinde erneut',
  installHelp:
    'Im Browsermenü Installieren oder Zum Home-Bildschirm wählen. Manche Browser verlangen ein vertrauenswürdiges Zertifikat. Bei getrenntem Speicher erneut koppeln.',
  install: 'Installieren',
  stale: 'Die Session hat sich geändert oder der Zugriff wurde verweigert. Aktuellen Stand prüfen.',
  keyWarning: 'Diese Taste an das laufende Terminal senden?',
  keys: 'Tastatur',
  interrupt: 'Strg+C',
  backspace: 'Löschen',
  tab: 'Tab',
  escape: 'Esc',
  enter: 'Enter',
  type: 'Text einfügen',
  question: 'Frage',
  file: 'Dateiänderung',
  command: 'Befehl',
  confirmAll: 'Alles Weitere in diesem Chat erlauben?',
  reply: 'Antworten',
  ownAnswer: 'Eigene Antwort',
  recommended: 'Empfohlen',
  deny: 'Ablehnen',
  approve: 'Einmal erlauben',
  pairing: 'Lokales Netzwerk wird geprüft …',
  custom: 'Eigenes Zertifikat. Adresse und Aussteller am Handy prüfen.',
  self: 'Lokales Zertifikat. Vor dem Vertrauen diesen Fingerabdruck mit dem Zertifikat im Browser vergleichen.',
  fingerprint: 'Zertifikat · SHA-256',
  clear: 'Keine passende App-Sperre gefunden.',
  unknown: 'Firewall-Status unbekannt.',
  blocked: 'Windows meldet eine eingehende Sperre für diese App. Das Handy kann eventuell keine Verbindung aufbauen.',
  checked: 'HTTPS funktioniert am Rechner. Der Zugriff vom Handy ist noch zu prüfen.',
  expires: 'Gültig bis',
  limit: 'Vor dem Koppeln ein Gerät entfernen.',
  allow: 'Freigaben und Terminaleingaben erlauben',
  allowStart: 'Sessions starten erlauben',
  device: 'Gerät',
  remove: 'Entfernen',
  devices: 'Gekoppelte Geräte',
  add: 'Weiteres Gerät koppeln',
  addFirst: 'Gerät koppeln',
  title: 'Remote Control',
  trust: 'Nicht verfügbar. Dafür kann ein vertrauenswürdiges Zertifikat nötig sein.',
  test: 'Verbindungstest',
  scan: 'Im selben WLAN scannen und eine Testnachricht senden. Der Test hat keinen Zugriff auf Projekte oder Agenten.',
  connected: 'Handy verbunden. Sende eine Testnachricht vom Handy.',
  received: 'Testnachricht erhalten. Die Verbindung funktioniert.',
  testEnd: 'Zum Beenden das Fenster schließen. Der Test endet nach 30 Minuten automatisch.',
  on: 'Freigegeben',
  paired: 'Gerät gekoppelt',
  forget: 'Alle Geräte entfernen und beenden',
  unsaved: 'Browserspeicher nicht verfügbar. Beim nächsten Besuch erneut koppeln.',
  intro:
    'Das Handy darf alle laufenden Sessions dieses Rechners und die Pull Requests der offenen Projekte lesen und Sessions der offenen Projekte anschreiben, auch spätere.',
  /** Ohne den Haken `autoStart`. */
  ends: 'Der Zugriff endet beim Ausschalten oder Beenden von Minimap.',
  start: 'Remote Control aktivieren',
  stop: 'Remote Control beenden',
  autoStart: 'Beim Start von Minimap aktivieren',
  gone: 'Diese Session ist nicht mehr verfügbar.',
  followUp: 'Nachricht nachreichen',
  /** Im Lauf geht nichts ab; der Text bleibt im Feld. */
  afterwards: 'Entwurf für danach',
  /** Nachrichten, die am Rechner auf das Ende des Laufs warten. */
  waiting: {
    title: 'Wartende Nachrichten',
    queued: 'Wartet',
    paused: 'Pausiert',
    withdraw: 'Zurücknehmen',
    goOn: 'Fortsetzen'
  },
  instructions: 'Im selben WLAN scannen. Jeder Code koppelt ein Gerät.',
  certificate: 'HTTPS konnte nicht eingerichtet werden. Bitte ~/.minimap-remote prüfen.',
  network: 'HTTPS konnte nicht starten. Netzwerkadresse prüfen und sicherstellen, dass Port 47831 frei ist.',
  /** Ein Entzug, der gilt, aber nicht gespeichert ist (`RemoteUnsaved`). */
  'removal-unsaved': 'Getrennt, aber nicht gespeichert: Der Entzug gilt nur bis zum Neustart von Minimap.',
  'right-unsaved': 'Recht entzogen, aber nicht gespeichert: Der Entzug gilt nur bis zum Neustart von Minimap.',
  'right-not-granted': 'Recht nicht gegeben: Es ließ sich nicht speichern.',
  unbuilt: 'Die Handyseite fehlt in dieser Installation. Bitte Minimap neu installieren.',
  loadingHelp: 'Die Seite lädt endlos?',
  firewall:
    'Beide Geräte müssen im selben WLAN sein. Prüfe, ob die Firewall am Rechner für diese App eingehende TCP-Verbindungen aus dem lokalen Netz auf Port 47831 erlaubt.',
  unavailable: 'Remote Control ist nicht verfügbar.',
  code: 'Zugangscode',
  connect: 'Verbinden',
  openInSafari: 'In Safari öffnen',
  connectHere: 'Hier verbinden',
  send: 'Senden',
  placeholder: 'Nachricht',
  denied: 'Zugangscode prüfen.',
  offline: 'Verbindung verloren. Rechner und Netzwerk prüfen.',
  refused: 'Versand unbestätigt. Vor erneutem Senden den Chat prüfen.',
  inputRefused: {
    busy: 'Gerade belegt.',
    closed: 'Projekt nicht geöffnet.',
    unsuited: 'Das nimmt die Session gerade nicht an.',
    command: 'Das erste Zeichen gilt in dieser Session als Befehl. Beginne den Auftrag mit einem Wort.',
    handed: 'Der Autopilot arbeitet daran.'
  },
  working: 'Arbeitet',
  sending: 'Wird gesendet',
  images: remoteImages,
  /** Projekte wählen und am Rechner öffnen (remote-control/83). */
  projects: remoteProjects,
  /** Unten kam etwas dazu, während man weiter oben liest. */
  newBelow: 'Neue Nachricht',
  copyAnswer: 'Antwort kopieren',
  /** Wie der letzte Auftrag endete, wenn nicht mit einer Antwort. */
  ending: {
    failed: 'Auftrag fehlgeschlagen',
    interrupted: 'Auftrag unterbrochen',
    unknown: 'Ausgang unbekannt',
    reason: {
      'rate-limited': 'Limit erreicht',
      'signed-out': 'Abgemeldet',
      'step-limit': 'Schrittgrenze erreicht',
      'context-full': 'Kontext voll',
      'server-crashed': 'Ollama abgestürzt'
    }
  },
  you: 'Du',
  agent: 'Agent',
  empty: 'Warte auf die erste Nachricht',
  close: 'Schließen',
  busy: 'Verbinde…',
  // Nur auf der Handyseite (src/renderer/src/phone/).
  asOf: (time: string): string => `Stand ${time}`,
  disconnected: 'Verbindung verloren',
  back: 'Zurück',
  cancel: 'Abbrechen',
  /** Wo eine Session läuft (`RemoteRow.place`). */
  place: {
    chat: 'Chat',
    terminal: 'Terminal in Minimap',
    external: 'Im Terminal',
    background: 'Im Hintergrund',
    vscode: 'In VS Code',
    desktop: 'In der Claude-Desktop-App'
  },
  project: 'Projekt',
  all: 'Alle',
  allProjects: 'Alle Projekte',
  /** Was der Projektfilter gerade ausblendet. */
  elsewhere: (count: number): string => (count === 1 ? '1 weitere braucht dich' : `${count} weitere brauchen dich`),
  /** Eine Anfrage in der Zeile ihrer Session. */
  asks: (kind: string, subject: string): string => `${kind}: ${subject}`,
  toRequest: 'Anfrage ansehen',
  /** Die nächste Session, die wartet. */
  next: (title: string): string => `Nächste: ${title}`,
  closedProject: 'Projekt nicht geöffnet',
  readOnly: 'Nur lesen',
  earlier: 'Ältere laden',
  checkThere: 'Session am Rechner prüfen',
  noRight: 'Gerät nicht freigeschaltet',
  toDevice: 'Rechte ansehen',
  tabs: { chats: 'Chats', inbox: 'Inbox', pulls: 'Backlog', device: 'Einstellungen' },
  /** Unterhaltungen mit Agenten (remote-control/80) und die Agenten selbst (81). */
  inbox: remoteInbox,
  agents: remoteAgents,
  /** Der belegte Kontext eines Chats (remote-control/60). */
  context: { used: (used: string, limit: string): string => `Kontext: ${used} von ${limit} Token` },
  connection: 'Verbindung',
  computer: 'Rechner',
  isConnected: 'Verbunden',
  state: 'Zustand',
  app: 'App',
  version: 'Version',
  signOut: 'Abmelden',
  confirmSignOut: 'Dieses Gerät abmelden?',
  marker: 'Kennung',
  rights: 'Rechte dieses Geräts',
  allowed: 'Erlaubt',
  off: 'Aus',
  right: {
    read: 'Lesen',
    send: 'Aufträge senden',
    control: 'Freigaben und Terminaleingaben',
    start: 'Sessions starten'
  },
  /** Das Gespräch und seine Zweige (remote-control/70, 71). */
  branchOff: 'Abzweigen',
  /** Zum Vorlesen, was die beiden Knöpfe unterscheidet: Der eine sendet sofort, der andere wählt nur die Stelle. */
  branchSend: 'Senden und abzweigen',
  branchHere: 'Ab dieser Antwort abzweigen',
  tree: {
    map: 'Mindmap',
    open: (count: number): string =>
      count === 0 ? 'Mindmap' : `Mindmap, ${count === 1 ? '1 Zweig' : `${count} Zweige`}`,
    branches: (count: number): string => (count === 1 ? '1 Zweig' : `${count} Zweige`),
    chats: (count: number): string => (count === 1 ? '1 Chat' : `${count} Chats`),
    /** Die Zeile, mit der ein Zweig beginnt. */
    from: (title: string): string => `aus „${title}“`,
    merged: (count: number): string => `Aus ${count} Zweigen`,
    /** Die Antwort, ab der die Nachricht abzweigt. */
    at: (text: string): string => `ab „${text}“`,
    atEnd: 'Am Ende weiter',
    thought: 'Gedanke',
    /** Das Eingabefeld der Mindmap: ab welchem Chat. */
    after: (title: string): string => `Ab „${title}“`,
    merge: 'Zusammenführen',
    pick: 'Zweige antippen',
    most: (count: number): string => `Höchstens ${count} Zweige`,
    task: 'Was soll daraus entstehen?',
    concept: (count: number): string => (count < 2 ? 'Konzept' : `Konzept aus ${count}`),
    /** Die erste Nachricht, wenn niemand etwas dazu schrieb. */
    conceptOf: (title: string): string => `Konzept: ${title}`,
    archive: (branches: number): string =>
      branches === 0
        ? 'Archivieren'
        : branches === 1
          ? 'Mit 1 Zweig archivieren'
          : `Mit ${branches} Zweigen archivieren`
  },
  /** Neben „Einmal erlauben“: mehr erlauben oder den Lauf anhalten. */
  otherWays: 'Weitere Möglichkeiten',
  interruptRun: 'Unterbrechen',
  /** Aus einer Idee wird ein Draft-PR (remote-control/20). */
  idea: {
    one: 'Idee',
    welcome: 'Was soll entstehen?',
    noWriting: 'Kein Anbieter darf hier schreiben',
    /** Gespräch und Entwurf (remote-control/21). */
    view: 'Ansicht',
    talk: 'Gespräch',
    draft: 'Entwurf',
    show: 'Entwurf ansehen',
    noDraft: 'Noch kein Entwurf',
    complete: 'Entwurf vollständig',
    outcome: 'Ergebnis',
    decisions: 'Entscheidungen',
    open: 'Offene Fragen',
    tickets: 'Tickets',
    left: (count: number): string => (count === 1 ? 'Letzte Frage' : `Noch ${count} Fragen`),
    /** Der Draft-PR (remote-control/22). */
    public: 'öffentlich',
    private: 'privat',
    publish: 'Draft-PR anlegen',
    publishing: 'Wird auf GitHub abgelegt …',
    /** Die Nachricht des Commits; `name`: wie das Vorhaben heißt. */
    commit: (name: string): string => `Plan und Tickets: ${name}`,
    /** Warum kein Draft-PR entstand oder er nicht den letzten Stand hat (`PublishReason`). */
    problem: {
      gone: 'Idee gerade nicht erreichbar.',
      busy: 'Der Agent arbeitet noch.',
      'no-remote': 'Projekt ohne Repository auf GitHub.',
      'signed-out': 'GitHub am Rechner nicht angemeldet.',
      rights: 'Keine Schreibrechte im Repository.',
      policy: 'Das Projekt verlangt Git-Hooks oder Signaturen. Am Rechner committen.',
      branch: 'Im Worktree ist ein anderer Branch ausgecheckt.',
      foreign: 'Der Branch enthält mehr als Plan und Tickets. Am Rechner prüfen.',
      empty: 'Noch kein Entwurf.',
      changed: 'Repository oder Sichtbarkeit haben sich geändert.',
      closed: 'Pull Request geschlossen.',
      handed: 'Der Pull Request ist beim Autopiloten.',
      commit: 'Commit fehlgeschlagen.',
      push: 'Push fehlgeschlagen.',
      github: 'GitHub antwortet nicht.',
      unconfirmed: 'Unbestätigt.'
    }
  },
  // Neue Session (remote-control/10).
  newSession: 'Neue Session',
  newChat: 'Neuer Chat',
  newIdea: 'Neue Idee',
  /** Überschrift über den Vorgaben dieses Geräts. */
  newChats: 'Neue Chats',
  prompt: sessionStart.prompt,
  folder: 'Arbeitsordner',
  folders: {
    main: sessionStart.mainFolder,
    worktree: 'Neuer Worktree',
    pull: 'Worktree des Pull Requests',
    idea: 'Idee mit Draft-PR'
  },
  /** Im Arbeitsordner arbeitet schon jemand. */
  sharedFolder: (folder: string): string => `${folder} · geteilt`,
  provider: 'Anbieter',
  /** Zustand eines Anbieters, der sich nicht wählen lässt, hinter seinem Namen. */
  providerState: { 'signed-out': 'nicht angemeldet', unavailable: 'nicht verfügbar' },
  noProvider: 'Kein Anbieter freigegeben',
  noProject: 'Kein Projekt geöffnet',
  loading: 'Lädt …',
  /** Der Rechner antwortet nicht, und es gibt keinen früheren Stand. */
  notLoaded: 'Nicht geladen',
  more: 'Mehr',
  less: 'Weniger',
  unread: 'Angebot nicht lesbar',
  retry: 'Erneut versuchen',
  starting: sessionStart.starting,
  /** Warum keine Session begann (`RemoteStartRefusal`); `unconfirmed`: Ob sie begann, ist offen. */
  startProblem: {
    right: 'Gerät nicht freigeschaltet.',
    closed: 'Projekt nicht geöffnet.',
    changed: 'Diese Auswahl ist am Rechner nicht mehr möglich.',
    'signed-out': 'Anbieter nicht angemeldet.',
    unavailable: 'Anbieter nicht verfügbar.',
    busy: 'Arbeitsordner belegt.',
    setup: 'Einrichtungsbefehle brauchen eine Zustimmung am Rechner.',
    worktree: 'Worktree konnte nicht vorbereitet werden.',
    failed: 'Session konnte nicht gestartet werden.',
    empty: `${sessionStart.reasons.empty}.`,
    'too-large': `${sessionStart.reasons['too-large']}.`,
    'no-history': `${sessionStart.reasons['no-history']}.`,
    'no-pull': 'Pull Request nicht mehr verfügbar.',
    'no-worktree': 'Pull Request ohne Worktree.',
    handed: 'Der Autopilot ist inzwischen weiter.',
    diverged: 'Der Worktree lässt sich nicht auf den Stand von GitHub bringen.',
    github: 'GitHub antwortet nicht.',
    unconfirmed: 'Start unbestätigt.'
  },
  worktreeKept: (branch: string): string => `Angelegt und noch da: ${branch}`,
  /** Die Übergabe eines Draft-PRs an den Autopiloten (remote-control/23). */
  autopilot: {
    give: 'An Autopilot geben',
    takeBack: 'Zurücknehmen',
    resume: 'Weiter mit Autopilot',
    state: { queued: 'Wartet auf Autopilot', running: 'Autopilot arbeitet', question: 'Autopilot braucht dich' },
    tickets: (count: number): string => (count === 1 ? '1 Ticket' : `${count} Tickets`),
    unanswered: (count: number): string => (count === 1 ? '1 offene Frage' : `${count} offene Fragen`),
    /** Warum Übergabe oder Zurücknehmen nicht ging (`HandoverRefusal`). */
    problem: {
      busy: 'Der Agent arbeitet noch.',
      missing: 'Dieser Pull Request ist nicht mehr verfügbar.',
      open: 'Fragen offen oder keine Tickets.',
      started: 'Ein Rechner hat schon angefangen.',
      fork: 'Der Branch liegt in einem Fork.',
      unpushed: 'Im Worktree ist noch nicht alles gepusht.',
      'signed-out': 'GitHub am Rechner nicht angemeldet.',
      rights: 'Keine Schreibrechte im Repository.',
      github: 'GitHub antwortet nicht.',
      uncertain: 'Unbestätigt.'
    }
  },
  /** Pull Requests auf dem Handy (remote-control/12); Stufen und Reiter stehen im Katalog der Pull Requests. */
  pulls: {
    /** Wie ein PR im Backlog steht (`pull-list.ts`). */
    lanes: {
      question: 'Braucht dich',
      running: 'Autopilot arbeitet',
      queued: 'Wartet auf Autopilot',
      review: 'Zur Prüfung',
      open: 'Offen'
    },
    /** Über dem Backlog (`PullFilters.vue`). */
    filter: {
      name: 'Filter und Sortierung',
      lane: 'Status',
      stage: 'Stufe',
      ci: 'CI',
      sort: 'Sortierung',
      clear: 'Filter zurücksetzen'
    },
    sorts: { status: 'Nach Status', newest: 'Zuletzt geändert', oldest: 'Am längsten unverändert' },
    built: ({ built, total }: { built: number; total: number }): string => `${built} von ${total} Tickets gebaut`,
    one: 'Pull Request',
    // Sessions zu einem Pull Request (remote-control/13).
    sessions: 'Sessions',
    enter: 'Zur Session',
    start: 'Session starten',
    noWorktree: 'Keiner',
    unlinked: 'Session gestartet, aber nicht mit dem Pull Request verknüpft.',
    empty: 'Keine Pull Requests in den offenen Projekten',
    unread: 'Pull Requests nicht lesbar',
    oneUnread: 'Pull Request nicht lesbar',
    worktree: 'Worktree',
    gone: 'Dieser Pull Request ist nicht mehr verfügbar.',
    neverSynced: 'Noch nicht abgeglichen',
    noServer: 'Nur auf diesem Rechner',
    fetchFailed: 'Git-Server nicht erreichbar',
    branches: 'Branches ohne Pull Request',
    distance: ({ ahead, behind }: { ahead: number; behind: number }): string => `${ahead} voraus, ${behind} zurück`,
    ci: { passed: 'CI grün', failed: 'CI rot', pending: 'CI läuft' },
    blocked: 'Blockiert',
    blockedBy: (refs: string): string => `Blockiert durch ${refs}`,
    check: {
      passed: 'Bestanden',
      failed: 'Fehlgeschlagen',
      running: 'Läuft',
      skipped: 'Übersprungen',
      cancelled: 'Abgebrochen',
      unknown: 'Unbekannt'
    },
    tickets: 'Tickets',
    ticketUnread: 'Nicht lesbar',
    details: 'Details',
    branch: 'Branch',
    commits: (count: number, more: boolean): string =>
      count === 1 ? '1 Commit' : `${count}${more ? '+' : ''} Commits`,
    files: (count: number): string => (count === 1 ? '1 Datei' : `${count} Dateien`),
    cut: 'Gekürzt',
    /** Warum an einer Datei Zeilen fehlen (`PrFileView.gap`); `same`: Es gibt keine, etwa beim Umbenennen. */
    gap: { none: 'Ohne Diff', cut: 'Diff gekürzt', large: 'Diff zu groß', same: 'Ohne geänderte Zeilen' },
    newest: (shown: number, total: number): string => `Die jüngsten ${shown} von ${total}`,
    first: (shown: number, total: number): string => `Die ersten ${shown} von ${total}`,
    failedChecks: (count: number): string =>
      count === 1 ? '1 Prüfung fehlgeschlagen' : `${count} Prüfungen fehlgeschlagen`,
    /** Vorschlag für die erste Nachricht; der Nutzer sieht und ändert ihn vor dem Senden. */
    fixChecks: (names: string): string => `Behebe die fehlgeschlagenen Prüfungen: ${names}`,
    noChecks: 'Keine Prüfungen',
    noComments: 'Keine Kommentare',
    noDiff: 'Kein Diff verfügbar',
    notRead: 'Kein Stand der Plattform',
    /** Warum Angaben fehlen (`PrView.problem`). */
    problem: {
      limited: 'GitHub-Limit erreicht',
      offline: 'Plattform nicht erreichbar',
      'signed-out': 'Nicht angemeldet',
      unavailable: 'Nicht verfügbar',
      stale: 'Stand veraltet',
      differs: 'Auf der Plattform steht ein anderer Stand',
      missing: 'Branch auf dem Rechner nicht gefunden',
      conflict: 'Angaben auf dem Rechner widersprechen sich',
      busy: 'Eine andere Aktion läuft',
      unsupported: 'Repository nicht unterstützt'
    }
  }
}
