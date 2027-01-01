import { routines } from './remote-routines'
import { remoteAbout } from './remote-about'
import { remoteAgents } from './remote-agents'
import { remoteAsks } from './remote-asks'
import { remoteImages } from './remote-images'
import { remoteMentions } from './remote-mentions'
import { remoteChecks } from './remote-checks'
import { remoteChats } from './remote-chats'
import { remoteActivity } from './remote-activity'
import { remoteEnding } from './remote-ending'
import { remoteGroups } from './remote-groups'
import { remoteOwners } from './remote-owners'
import { remoteLinks } from './remote-links'
import { remotePages } from './remote-pages'
import { remoteProjects } from './remote-projects'
import { remotePulls } from './remote-pulls'
import { remoteQuestions } from './remote-questions'
import { remoteRefused } from './remote-refused'
import { remoteInbox } from './remote-inbox'
import { remoteUpdateText } from './remote-update'
import { remoteTarget } from './remote-target'
import { remoteTree } from './remote-tree'
import { remoteWork } from './remote-work'
import { remoteVerdict } from './remote-verdict'
import { remoteStarting } from './remote-start'
import { remoteLapsed } from './remote-lapsed'
import { remoteLoading } from './remote-loading'
import { remoteWaiting } from './remote-waiting'
import { remoteWake } from './remote-wake'
import { remoteMenu } from './remote-menu'
import { sessionStart } from './session-start'

export const remote = {
  tool: 'Werkzeug',
  branch: 'Zweig beginnen',
  events: 'Sich selbst wecken lassen',
  /** Als `events` eine Bitte des Agenten; `reports` ist die Ansicht dazu. */
  pages: 'Berichte anlegen',
  /** Ebenso; `linked` sind die Verknüpfungen selbst. */
  links: 'Verknüpfung ändern',
  notification: 'Minimap braucht deine Aufmerksamkeit.',
  notifications: 'Benachrichtigen',
  /** Der Schalter dazu: Ohne offene Seite kommt nichts. */
  whileOpen: 'Bei offener Seite',
  /** Der Schalter dafür, dass ein Agent erfährt, welche Session am Handy offen ist (252). */
  sight: { title: 'Ansicht', tell: 'Offene Session mitteilen' },
  notAllowed: 'Im Browser nicht erlaubt',
  reconnecting: 'Verbinde erneut',
  installHelp:
    'Im Browsermenü Installieren oder Zum Home-Bildschirm wählen. Manche Browser verlangen ein vertrauenswürdiges Zertifikat. Bei getrenntem Speicher erneut koppeln.',
  install: 'Installieren',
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
  /** Warum eine Änderung ohne Inhalt dasteht; Namen nur, wenn nicht alle Dateien der Anfrage gemeint sind. */
  held: {
    'credential-file': (count: number, names: string) =>
      `Inhalt nicht angezeigt: ${count === 1 ? 'Datei' : 'Dateien'} mit Zugangsdaten${names && ` (${names})`}. Am Rechner prüfen und freigeben.`,
    'unclear-files': () => 'Inhalt nicht angezeigt: Betroffene Dateien unklar. Am Rechner prüfen und freigeben.'
  },
  pairing: 'Lokales Netzwerk wird geprüft …',
  custom: 'Eigenes Zertifikat. Adresse und Aussteller am Handy prüfen.',
  self: 'Lokales Zertifikat. Vor dem Vertrauen diesen Fingerabdruck mit dem Zertifikat im Browser vergleichen.',
  fingerprint: 'Zertifikat · SHA-256',
  clear: 'Keine passende App-Sperre gefunden.',
  unknown: 'Firewall-Status unbekannt.',
  blocked: 'Windows meldet eine eingehende Sperre für diese App. Das Handy kann eventuell keine Verbindung aufbauen.',
  checked: 'HTTPS funktioniert am Rechner. Der Zugriff vom Handy ist noch zu prüfen.',
  ...remoteActivity,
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
    'Das Handy darf alle laufenden Sessions dieses Rechners und die Pull Requests der offenen Projekte lesen und Chats der offenen Projekte anschreiben, auch spätere. In Ideen-Chats ändert der Agent Dateien im eigenen Worktree ohne Rückfrage.',
  /** Ohne den Haken `autoStart`. */
  ends: 'Der Zugriff endet beim Ausschalten oder Beenden von Minimap.',
  start: 'Remote Control aktivieren',
  stop: 'Remote Control beenden',
  autoStart: 'Beim Start von Minimap aktivieren',
  gone: 'Diese Session ist nicht mehr verfügbar.',
  followUp: 'Nachricht nachreichen',
  /** Im Lauf geht nichts ab; der Text bleibt im Feld. */
  afterwards: 'Entwurf für danach',
  waiting: remoteWaiting,
  lapsed: remoteLapsed,
  instructions: 'Im selben WLAN scannen. Jeder Code koppelt ein Gerät.',
  certificate: 'HTTPS konnte nicht eingerichtet werden. Bitte ~/.minimap-remote prüfen.',
  'certificate-changed': 'Zertifikat geändert: Remote Control startet erst nach deiner Bestätigung.',
  'certificate-not-saved': 'Remote Control ist nicht gestartet: Das Zertifikat ließ sich nicht im Profil festhalten.',
  /** Das Zertifikat, das auf die Bestätigung wartet (`CertificateChange`). */
  certificateChange: {
    ask: 'Übernimm es nur, wenn du den Wechsel kennst: ein selbst hinterlegtes Zertifikat oder ein anderes Minimap-Profil auf diesem Rechner.',
    now: 'Neues Zertifikat · SHA-256',
    before: 'Bisheriges Zertifikat · SHA-256',
    unknown: 'Das bisherige Zertifikat ist nicht bekannt.',
    accept: 'Zertifikat übernehmen und aktivieren'
  },
  network: 'HTTPS konnte nicht starten. Netzwerkadresse prüfen und sicherstellen, dass Port 47831 frei ist.',
  /** Ein Entzug, der gilt, aber nicht gespeichert ist (`RemoteUnsaved`). */
  'removal-unsaved': 'Getrennt, aber nicht gespeichert: Nach einem Neustart von Minimap gilt die Kopplung wieder.',
  'right-unsaved': 'Recht entzogen, aber nicht gespeichert: Nach einem Neustart von Minimap gilt es wieder.',
  'right-not-granted': 'Recht nicht gegeben: Es ließ sich nicht speichern.',
  /** Chats mit einer Erlaubnis, deren Gerät sie nicht mehr geben dürfte (`RemoteLeft`). */
  left: {
    title: 'Erlaubnisse gelten noch',
    removed: 'Entferntes Gerät',
    takeBack: 'Zurücknehmen',
    takeBackFrom: (chat: string): string => `Erlaubnisse zurücknehmen: ${chat}`
  },
  /** Was im Bestand der Geräte steht und nicht gilt (`DeviceNotice`); `device` ist der Anfang der Kennung. */
  notice: {
    unpaired: (device: string): string => `Gerät ${device} gilt nicht: außerhalb von Minimap eingetragen.`,
    removed: (device: string): string => `Gerät ${device} gilt nicht: bereits entfernt.`,
    right: (device: string): string => `Recht von Gerät ${device} gilt nicht: nicht in Minimap erteilt.`,
    unreadable: 'Gerätebestand nicht lesbar. Kein Gerät ist gekoppelt.',
    'journal-unreadable': 'Journal der Erteilungen nicht lesbar. Kein Gerät ist gekoppelt.',
    'old-devices': 'Bisherige Geräte einmal neu koppeln.'
  },
  unbuilt: 'Die Handyseite fehlt in dieser Installation. Bitte Minimap neu installieren.',
  loadingHelp: 'Die Seite lädt endlos?',
  firewall:
    'Beide Geräte müssen im selben WLAN sein. Prüfe, ob die Firewall am Rechner für diese App eingehende TCP-Verbindungen aus dem lokalen Netz auf Port 47831 erlaubt.',
  unavailable: 'Remote Control ist nicht verfügbar.',
  pairTitle: 'Mit deinem Rechner verbinden',
  code: 'Zugangscode',
  codeMissing: (digits: number): string => (digits === 1 ? 'Noch eine Ziffer' : `Noch ${digits} Ziffern`),
  codeNotFound: 'Darin steht kein sechsstelliger Code.',
  openInSafari: 'In Safari öffnen',
  connectHere: 'Hier verbinden',
  send: 'Senden',
  placeholder: 'Nachricht',
  denied: 'Zugangscode prüfen.',
  offline: 'Verbindung verloren. Rechner und Netzwerk prüfen.',
  refused: 'Versand unbestätigt. Vor erneutem Senden den Chat prüfen.',
  inputRefused: remoteRefused,
  working: 'Arbeitet',
  /** Wo deine Nachricht gerade ist (remote-control/358); danach „Arbeitet“. */
  steps: {
    sending: 'Wird gesendet …',
    offline: 'Keine Verbindung, wird erneut versucht …',
    starting: 'Angekommen, Agent startet …',
    thinking: 'Agent denkt nach …',
    /** Ohne den Agenten: für Vorleser und neben einem laufenden Auftrag. */
    received: 'Angekommen'
  },
  sending: 'Wird gesendet',
  images: remoteImages,
  waits: remoteLoading,
  mentions: remoteMentions,
  /** Projekte wählen und am Rechner öffnen (remote-control/83). */
  projects: remoteProjects,
  save: 'Speichern',
  rename: 'Umbenennen',
  /** Vor dem Feld mit dem Namen eines Chats. */
  chatName: 'Name des Chats',
  chats: remoteChats,
  groups: remoteGroups,
  owners: remoteOwners,
  /** Unten kam etwas dazu, während man weiter oben liest. */
  newBelow: 'Neue Nachricht',
  /** Darunter steht, was seit dem letzten Blick dazukam. */
  news: 'Neu',
  copyAnswer: 'Antwort kopieren',
  copyText: 'Text kopieren',
  ending: remoteEnding,
  you: 'Du',
  agent: 'Agent',
  empty: 'Warte auf die erste Nachricht',
  close: 'Schließen',
  busy: 'Verbinde…',
  // Nur auf der Handyseite (src/renderer/src/phone/).
  asOf: (time: string): string => `Stand ${time}`,
  disconnected: 'Verbindung verloren',
  /** Dasselbe in einem Wort, für die Titelleiste. */
  cut: 'Getrennt',
  since: (time: string): string => `Seit ${time}`,
  /** Die Freigabe läuft, weil ein `minimap serve --remote` offen ist. */
  byTerminal: 'Am Terminal eingeschaltet',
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
  /** Was der Projektfilter gerade ausblendet. */
  elsewhere: (count: number): string => (count === 1 ? '1 weitere braucht dich' : `${count} weitere brauchen dich`),
  /** Eine Anfrage in der Zeile ihrer Session. */
  asks: (kind: string, subject: string): string => `${kind}: ${subject}`,
  toRequest: 'Anfrage ansehen',
  /** Die nächste Session, die wartet. */
  next: (title: string): string => `Nächste: ${title}`,
  closedProject: 'Projekt nicht geöffnet',
  readOnly: 'Nur lesen',
  /** Ein Chat mit einer Antwort oder Frage, die noch niemand sah; nur für Vorleser, sonst sagt es der kräftige Titel. */
  unseen: 'Ungelesen',
  /** Ungelesenes in einem seiner Zweige, die die Liste gerade nicht zeigt. */
  unseenBelow: 'Zweige mit Ungelesenem',
  earlier: 'Ältere laden',
  checkThere: 'Session am Rechner prüfen',
  noRight: 'Gerät nicht freigeschaltet',
  toDevice: 'Rechte ansehen',
  tabs: { home: 'Projekte', chats: 'Chats', inbox: 'Inbox', pulls: 'Backlog', device: 'Einstellungen' },
  /** Unterhaltungen mit Agenten (remote-control/80) und die Agenten selbst (81). */
  inbox: remoteInbox,
  agents: remoteAgents,
  routines,
  about: remoteAbout,
  menu: remoteMenu,
  connection: 'Verbindung',
  computer: 'Rechner',
  isConnected: 'Verbunden',
  version: 'Version',
  update: remoteUpdateText,
  verdict: remoteVerdict,
  wake: remoteWake,
  reports: remotePages,
  linked: remoteLinks,
  signOut: 'Abmelden',
  confirmSignOut: 'Dieses Gerät abmelden?',
  thisDevice: 'Dieses Gerät',
  marker: 'Kennung',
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
  branchHere: 'Ab dieser Antwort abzweigen',
  tree: remoteTree,
  target: remoteTarget,
  /** Freigaben (remote-control/235). */
  approval: remoteAsks,
  /** Fragen der Agenten in eigenen Ansichten (remote-control/431). */
  questions: remoteQuestions,
  work: remoteWork,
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
  newChatIn: (project: string): string => `Neuer Chat in ${project}`,
  newIdea: 'Neue Idee',
  /** Überschrift über den Vorgaben dieses Geräts. */
  newChats: 'Neue Chats',
  prompt: sessionStart.prompt,
  folder: 'Arbeitsordner',
  folders: {
    main: sessionStart.mainFolder,
    worktree: 'Neuer Worktree',
    idea: 'Idee mit Draft-PR'
  },
  /** Im Arbeitsordner arbeitet schon jemand. */
  sharedFolder: (folder: string): string => `${folder} · geteilt`,
  /** Steht vor dem Senden da, wenn der neue Chat dort begänne. */
  crowded: 'Im Hauptordner arbeitet schon jemand.',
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
  startSteps: remoteStarting,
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
    'no-pull': 'Diese Arbeit ist nicht mehr verfügbar.',
    'no-worktree': 'Zu dieser Arbeit gibt es keinen Worktree.',
    handed: 'Der Autopilot ist inzwischen weiter.',
    diverged: 'Der Worktree lässt sich nicht auf den Stand von GitHub bringen.',
    'no-item': 'Ein angehängter Eintrag ist nicht mehr da.',
    github: 'GitHub antwortet nicht.',
    begun: 'Der erste Versuch hat schon einen Chat begonnen. Deine neue Eingabe ist nicht gesendet.',
    slow: 'Ein Schritt antwortete nicht rechtzeitig.',
    cancelled: 'Der Start ist abgebrochen.',
    occupied: remoteStarting.busy,
    unconfirmed: 'Start unbestätigt.'
  },
  /** Was von einem gemerkten Start fehlt (remote-control/449). */
  startLapse: {
    part: (was: string, now: string): string => `„${was}“ steht nicht mehr zur Wahl. Jetzt gilt „${now}“.`,
    project: (now: string): string => `Das gewählte Projekt ist nicht mehr geöffnet. Jetzt gilt „${now}“.`,
    accept: 'So übernehmen',
    attached: 'Die Anhänge haben das Neuladen nicht überstanden. Hänge sie neu an.'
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
      missing: 'Diese Arbeit ist nicht mehr verfügbar.',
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
  checks: remoteChecks,
  pulls: remotePulls
}
