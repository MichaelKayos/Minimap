/**
 * Port „App-Daten“: Die Dateien der App im Nutzerdatenordner (nicht die von
 * Claude Code). Lesen, einen Schlüssel setzen, eine Datei ändern.
 * Umgesetzt in `adapters/app-data/`.
 */
import type { FeedbackRestart } from './feedback-drafts'
import type { StoredRead, StoredWrite } from './stored-content'

/** Die Dateien der App. `settings.json` schreibt nur `createSettings` (`src/main/settings/`, app-rahmen/50). */
export const APP_FILES = {
  settings: 'settings.json',
  /** Rückmeldungen zu Minimap, unabhängig vom geöffneten Projekt (release/08). */
  feedbackDrafts: 'feedback-drafts.json',
  /** Die Werte der Einstellungsschicht für alle Ordner und je Ordner (app-rahmen/118); nur ihr Adapter liest sie. */
  settingValues: 'setting-values.json',
  folderSettings: 'folder-settings.json',
  /** Die Werte der Geheimnisse, vom System verschlüsselt, je Verweis (app-rahmen/123); nur ihr Adapter liest sie. */
  secrets: 'secrets.json',
  windowState: 'window-state.json',
  environments: 'environments.json',
  /** Die offenen Projekte für den Start nach einem stillen Update (remote-control/121). */
  openProjects: 'open-projects.json',
  /** Der Stand, mit dem die App zuletzt lief (remote-control/142). */
  lastStand: 'last-stand.json',
  newSession: 'new-session.json',
  workflow: 'workflow.json',
  reviewHistory: 'review-history.json',
  /** Die Umgebungen, für die der lokale Rückblick ausgeschaltet wurde (verified-delivery/11). */
  reviewHistoryOff: 'review-history-off.json',
  reviewTimes: 'review-times.json',
  assignments: 'workflow-assignments.json',
  independentReviews: 'independent-reviews.json',
  reviewChatLinks: 'review-chat-links.json',
  pointEvidence: 'point-evidence.json',
  reviewNotes: 'workflow-review-notes.json',
  workflowWorkspaces: 'workflow-workspaces.json',
  workflowPolicy: 'workflow-policy.json',
  workflowRuns: 'workflow-runs.json',
  startedFrom: 'started-from.json',
  sessionRegister: 'session-register.json',
  /** Der alte gemeinsame Bestand der Chats und die vier Dateien danach. Jeder Chat hat eigene Dateien (`ports/chat-files.ts`). */
  nativeSessions: 'native-sessions.json',
  /** Was seit der letzten Fassung davon dazukam (remote-control/313). */
  nativeSessionsTail: 'native-sessions-tail.json',
  /** Die letzte Wahl des Besitzers je nativer Session (E329), getrennt, damit eine ältere App ihre Chats weiter liest. */
  nativeDrafts: 'native-drafts.json',
  nativeOwnerOptions: 'native-owner-options.json',
  /** Welches Gerät „Alles erlauben“ an einer nativen Session einschaltete (remote-control/368), getrennt aus demselben Grund. */
  nativeAllowedBy: 'native-allowed-by.json',
  /** Startbelege aus dem gemeinsamen Bestand vor dem Umzug der Chats. */
  nativeCommandReceipts: 'native-command-receipts.json',
  routines: 'routines.json',
  nativeAutomations: 'native-automations.json',
  automaticSessions: 'automatic-sessions.json',
  /** Jede Session, in der ein Minimap-Agent je dachte (agents-actors-and-personas/71); die Liste zeigt sie nicht. */
  agentSessions: 'agent-sessions.json',
  /** Die Sessions je Umgebung und Epic, die „Neue Session in diesem Epic“ startete (kosten/13). */
  epicSessions: 'epic-sessions.json',
  /** Favorit, Gelesen, Gruppe und Reihenfolge der Chats (remote-control/382). */
  chatList: 'chat-list.json',
  /** Die vier bis remote-control/382. Niemand schreibt sie mehr, nur Gelöschtes geht heraus. */
  sessionFavorites: 'session-favorites.json',
  chatReads: 'chat-reads.json',
  chatGroups: 'chat-groups.json',
  chatOrder: 'chat-order.json',
  pullOrder: 'pull-order.json',
  remoteIds: 'remote-ids.json',
  /** Die Nachrichten vom Handy, die noch warten oder verfallen sind (remote-control/157). */
  heldMessages: 'held-messages.json',
  /** Das Gerät je Antwort, die ihr Agent noch nicht hat (remote-control/432). */
  answerSenders: 'answer-senders.json',
  /** Welche Chats Minimap bei einer Änderung weckt (remote-control/124). */
  chatWakes: 'chat-wakes.json',
  /** Was Agenten an ihren Chats verknüpft haben (remote-control/238). */
  chatLinks: 'chat-links.json',
  /** Welche Tickets und Features sie dabei meinen, je Umgebung (remote-control/265). */
  boardSessions: 'board-sessions.json',
  prices: 'prices.json',
  /** Bezeichnung und Kennung dieses Rechners für die Momentaufnahme fürs Team (kosten/09). */
  machineLabel: 'machine-label.json',
  layouts: 'layouts.json',
  /** Die Wahl der rechten Seitenleiste je Umgebung (native-agent-sessions/53, D50). */
  rightSidebar: 'right-sidebar.json',
  workspaceLibrary: 'workspace-library.json',
  /** Der letzte Stand der Pull Requests je Umgebung, solange ein Autopilot auf sie hört (workflows/71, ADR 0050). */
  pullRequestWatch: 'pull-request-watch.json',
  worktrees: 'worktrees.json',
  worktreeSetup: 'worktree-setup.json',
  extraChoices: 'extra-choices.json',
  fileReviews: 'file-reviews.json',
  reviewCompletions: 'review-completions.json',
  markdownDrafts: 'markdown-drafts.json',
  directAliases: 'direct-aliases.json',
  providerPolicy: 'provider-policy.json',
  providerSettings: 'provider-settings.json',
  workflowTriggers: 'workflow-triggers.json',
  /** Vorschläge der Agenten für Autopiloten, bis ein Mensch sie einschaltet oder verwirft (workflows/78). */
  workflowProposals: 'workflow-proposals.json',
  workflowGrantRequests: 'workflow-grant-requests.json',
  autopilot: 'autopilot.json',
  autopilotRuns: 'autopilot-runs.json',
  /** Summen der Autopilot-Läufe je Umgebung und Woche (laufgrenzen/04). */
  autopilotRunCounts: 'autopilot-run-counts.json',
  /** Die Autopilot-Läufe, die auf eine benannte Entscheidung warten (agent-driven-interactions/22, Q47). */
  autopilotDecisions: 'autopilot-decisions.json',
  /** Die Rückfragen des Autopiloten aus den Tickets (agent-inbox/13). */
  autopilotQuestions: 'autopilot-questions.json',
  inboxDeferrals: 'inbox-deferrals.json',
  inboxBackground: 'inbox-background.json',
  inboxView: 'inbox-view.json',
  inboxTemplates: 'inbox-templates.json',
  inboxDrafts: 'inbox-drafts.json',
  browserTabs: 'browser-tabs.json',
  /** Die Zuordnung Prototyp → Session je Umgebung (design-studio/08, N14). */
  studio: 'studio.json',
  personaEvidence: 'persona-evidence.json',
  personaDrafts: 'persona-drafts.json',
  interviews: 'studio-interviews.json',
  researchPool: 'research-pool.json',
  /** Das Zustelljournal der Aufträge je Umgebung (design-studio/17, S5, N5). */
  studioHandoffs: 'studio-handoffs.json',
  /** Welche Session welche Datei für `--mcp-config` hat (design-studio/24, S4). */
  studioTool: 'studio-tool.json',
  studioRules: 'studio-rules.json',
  /** Welche Umgebung die Operationen `interactions.*` bekommt (agent-driven-interactions/02, Q75). */
  interactionSettings: 'interaction-settings.json',
  /** Welche Session aus `claude --bg` welche Datei für `--mcp-config` mit dem Server `minimap` hat (ADR 0047). */
  sessionServerFiles: 'session-server-files.json',
  /** Dasselbe bis Fassung mit `minimap-interactions`; Einträge, die nur hier stehen, zählen weiter (agenten-zugriff/28). */
  interactionSessions: 'interaction-sessions.json',
  recentItems: 'recent-items.json',
  /** Stand, Antwortereignisse und Zustellaufträge der Interaktionen je Umgebung (agent-driven-interactions/06). */
  interactions: 'interactions.json',
  /** Die Verknüpfungen von Hand einer Interaktion mit Feature und Ticket (agent-driven-interactions/19, Q44). */
  interactionLinks: 'interaction-links.json',
  /** Angeheftete Favoriten und gespeicherte Werkzeuge der Interaktionen (agent-driven-interactions/23, Q59, Q69). */
  interactionPins: 'interaction-pins.json',
  /** Persönliche und Projektvorlagen der Interaktionen, bereinigt gespeichert (agent-driven-interactions/23, Q41). */
  interactionTemplates: 'interaction-templates.json',
  /** Definitionen eigener Komponenten je Umgebung, unveränderlich je Version (agent-driven-interactions/59, E12). */
  interactionComponents: 'interaction-components.json',
  /** Vertrauen je Ordner in seine Erweiterungen, mit Hash je Erweiterung (erweiterungen/11, Q7). */
  extensionTrust: 'extension-trust.json',
  /** Die Grants der Werkzeuge „extensions“: welche Erweiterung welcher Umgebung eine Session baut (erweiterungen/17). */
  extensionTools: 'extension-tools.json',
  /** Entwicklermodus und Entwicklungsordner der Erweiterungen (erweiterungen/13, Q25, Q36). */
  extensionDevelopment: 'extension-development.json',
  /** Abweichungen der Prompttexte je Text und Sprache (cli-aufrufe/15, ADR 0046). */
  prompts: 'prompts.json',
  /** Gewählte Programme je Anbieter (cli-aufrufe/07), später die Abweichungen der Aufrufe (cli-aufrufe/08, ADR 0045). */
  cliCalls: 'cli-calls.json',
  /** Die Konten der Anbieter: Name, Ordner und gehashte Kontokennung (mehrere-konten/02, ADR 0037). */
  accounts: 'accounts.json',
  /** Welche Session Minimap in welchem weiteren Konto startete (mehrere-konten/04). */
  sessionAccounts: 'session-accounts.json',
  /** Der Index der persönlichen Whiteboards: Gruppen, Archiv, Vorlagen (whiteboards/06). */
  whiteboardsPersonal: 'whiteboards-personal.json',
  /** Anheftungen und Reihenfolge der Whiteboards je Bereich und Umgebung, nur lokal (whiteboards/06). */
  whiteboardViews: 'whiteboard-views.json'
} as const

// Verschiedene Koordinatoren dürfen die Freigaben anderer Inboxen auch beim gleichzeitigen Schreiben nicht ersetzen.
export type AppFile =
  | HistoryFile
  | HistoryIndex
  | (typeof APP_FILES)[keyof typeof APP_FILES]
  | `inbox-roles-${string}.json`
  | `inbox-access-${string}.json`
  | `inbox-setup-${string}.json`
  /** Ein Notstopp je Stamm, nach dem Hash seines Pfads: Eine kaputte Datei hält nur ihren Ordner an (agent-inbox/67). */
  | `inbox-stop-${string}.json`
  | `inbox-history-${string}.json`
  /** Das Kostenbuch einer Umgebung (kosten/05): eine Datei je Umgebung, damit ein großer Ordner nicht alle anderen neu schreibt. */
  | `cost-book-${string}.json`
  | ExtensionFile
  /** `settings.json` vor dem Schritt eines Umzugs in die Einstellungsschicht (app-rahmen/120). */
  | `settings-before-${number}.json`
/** Einstellungen und Daten einer Erweiterung, in ihrem eigenen Ordner (erweiterungen/09, Q18). */
type ExtensionFile = `extension-data/${string}/settings.json` | `extension-data/${string}/data.json`
export type HistoryFile = `markdown-history/${string}/v-${string}.json`
export type HistoryIndex = `markdown-history/${string}/index.json`

/**
 * Jede Datei ist ein JSON-Objekt und trägt `version` (die Fassung der App, die sie
 * schrieb); der Adapter setzt sie beim Schreiben und nimmt sie beim Lesen weg. Eine Datei
 * ohne `version` gilt als Fassung 1. Gültiges JSON in anderer Form (Liste, Zahl, `null`)
 * gilt wie eine Datei, die kein JSON ist.
 *
 * Kein Aufruf wirft wegen der Datei; das Protokoll nennt den Fehler des Systems.
 */
export interface AppData {
  /** Bindet die einmalige Bestätigung ausschließlich an die Rückmeldungen dieses Profils. */
  prepareFeedbackRestart?(): FeedbackRestart
  /** Entfernt genau eine vom Index freigegebene lokale Markdown-Version. */
  removeHistoryVersion(file: HistoryFile): { reason: 'unavailable' } | undefined
  /**
   * Der eine Leseweg: der Inhalt ohne `version`, oder warum er nicht gilt. Was ein Grund bedeutet, wählt der
   * Aufrufer: `usableContent` nimmt eine kaputte Datei als leer, `contentOf` jeden Grund.
   * Eine Datei einer neueren Fassung wird nirgends mehr teilweise gelesen: Nach einem Rückschritt der App gilt
   * überall die Vorgabe, und die Datei bleibt, wie sie ist.
   */
  read(file: AppFile): StoredRead
  /**
   * Der Stempel der Datei, für Leser, die sehr oft fragen: Ist er noch derselbe, steht noch dasselbe darin. `undefined`, wenn
   * es sie nicht gibt oder ihre letzte Änderung so jung ist, dass eine weitere denselben Stempel haben könnte.
   */
  stampOf?(file: AppFile): string | undefined
  /**
   * Setzt einen Schlüssel der Datei (ein Objekt); die übrigen bleiben. `undefined` entfernt ihn.
   * Lesen, Ändern und Schreiben laufen ohne Unterbrechung: Zwei Schreiber derselben Datei
   * verlieren einander keine Schlüssel. Eine Datei, die kein JSON enthält, bleibt vorher als
   * `<name>.corrupt-<Zeitstempel>` erhalten und kommt ins Protokoll.
   */
  setKey(file: AppFile, key: string, value: unknown): StoredWrite
  /**
   * Liest die Datei (`undefined`, wenn es sie nicht gibt oder sie kein JSON enthält), ruft `change`
   * mit dem Inhalt auf und ersetzt die Datei durch das Ergebnis, in einem Zug.
   * `undefined` als Ergebnis von `change` schreibt keinen neuen Inhalt (`unchanged`). Eine Datei mit neuerer
   * `version` bleibt unverändert; `change` läuft dann nicht. Mit `onCorrupt: 'preserve'` gilt
   * das auch für beschädigte Dateien, die sonst zur Sicherung umbenannt werden. Mit `onCorrupt: 'copy'` ist die
   * Sicherung eine Kopie: Scheitert das Schreiben danach, liegt die beschädigte noch da und gilt nicht als fehlend.
   */
  update(
    file: AppFile,
    change: (current: unknown) => unknown,
    options?: { onCorrupt: 'preserve' | 'copy' }
  ): StoredWrite
}
