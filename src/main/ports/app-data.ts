/**
 * Port „App-Daten“: Die Dateien der App im Nutzerdatenordner (nicht die von
 * Claude Code). Lesen, einen Schlüssel setzen, eine Datei ändern.
 * Umgesetzt in `adapters/app-data/`.
 */

/** Die Dateien der App. `settings.json` schreibt nur `createSettings` (`src/main/settings/`, app-rahmen/50). */
export const APP_FILES = {
  settings: 'settings.json',
  windowState: 'window-state.json',
  environments: 'environments.json',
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
  nativeSessions: 'native-sessions.json',
  nativeAutomations: 'native-automations.json',
  automaticSessions: 'automatic-sessions.json',
  /** Die Sessions je Umgebung und Epic, die „Neue Session in diesem Epic“ startete (kosten/13). */
  epicSessions: 'epic-sessions.json',
  prices: 'prices.json',
  layouts: 'layouts.json',
  workspaceLibrary: 'workspace-library.json',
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
  autopilot: 'autopilot.json',
  autopilotRuns: 'autopilot-runs.json',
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
  recentItems: 'recent-items.json',
  /** Vertrauen je Ordner in seine Erweiterungen, mit Hash je Erweiterung (erweiterungen/11, Q7). */
  extensionTrust: 'extension-trust.json',
  /** Die Grants der Werkzeuge „extensions“: welche Erweiterung welcher Umgebung eine Session baut (erweiterungen/17). */
  extensionTools: 'extension-tools.json',
  /** Entwicklermodus und Entwicklungsordner der Erweiterungen (erweiterungen/13, Q25, Q36). */
  extensionDevelopment: 'extension-development.json'
} as const

// Verschiedene Koordinatoren dürfen die Freigaben anderer Inboxen auch beim gleichzeitigen Schreiben nicht ersetzen.
export type AppFile =
  | HistoryFile
  | HistoryIndex
  | (typeof APP_FILES)[keyof typeof APP_FILES]
  | `inbox-roles-${string}.json`
  | `inbox-access-${string}.json`
  | `inbox-setup-${string}.json`
  | `inbox-history-${string}.json`
  /** Das Kostenbuch einer Umgebung (kosten/05): eine Datei je Umgebung, damit ein großer Ordner nicht alle anderen neu schreibt. */
  | `cost-book-${string}.json`
  | ExtensionFile
/** Einstellungen und Daten einer Erweiterung, in ihrem eigenen Ordner (erweiterungen/09, Q18). */
type ExtensionFile = `extension-data/${string}/settings.json` | `extension-data/${string}/data.json`
export type HistoryFile = `markdown-history/${string}/v-${string}.json`
export type HistoryIndex = `markdown-history/${string}/index.json`

/** Für Aufrufer, die nur bei einer belegbar leeren Datei einen neuen Stand annehmen dürfen. */
type AppDataRead = { kind: 'missing' | 'unavailable' } | { kind: 'read'; value: Record<string, unknown> }

/**
 * Jede Datei ist ein JSON-Objekt und trägt `version` (die Fassung der App, die sie
 * schrieb); der Adapter setzt sie beim Schreiben und nimmt sie beim Lesen weg. Eine Datei
 * ohne `version` gilt als Fassung 1. Gültiges JSON in anderer Form (Liste, Zahl, `null`)
 * gilt wie eine Datei, die kein JSON ist.
 */
type CheckedAppData =
  | { ok: true; value: Record<string, unknown> | undefined }
  | { ok: false; reason: 'corrupt' | 'unsupported-version' | 'io' }

export interface AppData {
  /** Entfernt genau eine vom Index freigegebene lokale Markdown-Version. */
  removeHistoryVersion(file: HistoryFile): { reason: 'unavailable' } | undefined
  /**
   * Der Inhalt der Datei, ohne `version`; `undefined`, wenn es sie nicht gibt oder sie kein JSON enthält.
   * Ist sie nicht lesbar, wirft der Aufruf: Nicht lesbar heißt nicht leer.
   */
  read(file: AppFile): unknown
  /** Unterscheidet fehlende von unlesbaren, kaputten oder neueren Dateien. */
  inspect(file: AppFile): AppDataRead
  /** `undefined` nur bei fehlender Datei. Unlesbare, kaputte oder neuere Dateien liefern einen Fehlergrund. */
  readChecked(file: AppFile): CheckedAppData
  /**
   * Setzt einen Schlüssel der Datei (ein Objekt); die übrigen bleiben. `undefined` entfernt ihn.
   * Lesen, Ändern und Schreiben laufen ohne Unterbrechung: Zwei Schreiber derselben Datei
   * verlieren einander keine Schlüssel. Eine Datei, die kein JSON enthält, bleibt vorher als
   * `<name>.corrupt-<Zeitstempel>` erhalten und kommt ins Protokoll.
   */
  setKey(file: AppFile, key: string, value: unknown): void
  /**
   * Liest die Datei (`undefined`, wenn es sie nicht gibt oder sie kein JSON enthält), ruft `change`
   * mit dem Inhalt auf und ersetzt die Datei durch das Ergebnis, in einem Zug.
   * `undefined` als Ergebnis von `change` schreibt keinen neuen Inhalt. Eine Datei mit neuerer
   * `version` bleibt unverändert; `change` läuft dann nicht. Mit `onCorrupt: 'preserve'` gilt
   * das auch für beschädigte Dateien, die sonst zur Sicherung umbenannt werden.
   */
  update(file: AppFile, change: (current: unknown) => unknown, options?: { onCorrupt: 'preserve' }): void
}
