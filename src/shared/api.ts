import type { ClaudeCheckResult } from './claude-check'
import type { Environment, RecentEnvironment } from './environment'
import type {
  ExplorerListing,
  FileSearchChunk,
  PreviewSlot,
  PreviewUpdate,
  SaveResult
} from './explorer'
import type {
  ClaudeDefaults,
  FolderList,
  Model,
  NewSessionForm,
  NewSessionRequest
} from './new-session'
import type {
  HistoryEntry,
  RenameSessionResult,
  ResumeSessionResult,
  Session,
  SessionMenuChoice,
  SessionMenuEntry,
  SessionOverviews,
  StartSessionResult
} from './session'
import type {
  TerminalData,
  TerminalExit,
  TerminalScreen,
  TerminalScreenRequest,
  TerminalSize
} from './terminal'

/** Was das Preload-Skript der Oberfläche unter `window.minimap` anbietet. */
export interface MinimapApi {
  checkClaude(): Promise<ClaudeCheckResult>
  /** Umgebung dieses Fensters. `null` im Fenster mit der Startseite. */
  windowEnvironment(): Promise<Environment | null>
  /**
   * Der Git-Branch der Umgebung, oder nichts, wenn sie zu keinem Repo gehört.
   * Er kommt über `onGitBranch`, sofort und danach bei jeder Änderung. Dort
   * vorher anmelden.
   */
  watchGitBranch(): void
  onGitBranch(listener: (branch: string | undefined) => void): () => void
  /** Öffnet die Startseite oder holt ihr Fenster nach vorn. */
  showStartPage(): Promise<void>
  /** Die zuletzt geöffneten Umgebungen, neueste zuerst. */
  recentEnvironments(): Promise<RecentEnvironment[]>
  /** Meldet jede neue Liste. Gibt eine Funktion zum Abmelden zurück. */
  onRecentEnvironmentsChanged(listener: (environments: RecentEnvironment[]) => void): () => void
  /** Lässt einen Ordner wählen und öffnet ihn wie `openEnvironment`. */
  chooseEnvironment(): Promise<void>
  /**
   * Öffnet die Umgebung oder holt ihr Fenster nach vorn. Danach schließt sich
   * dieses Fenster, außer es zeigt die Umgebung selbst.
   */
  openEnvironment(path: string): Promise<void>
  /** Die Sessions der Umgebung dieses Fensters, nach Startzeit, älteste zuerst. */
  sessions(): Promise<Session[]>
  /** Meldet jede neue Liste. Gibt eine Funktion zum Abmelden zurück. */
  onSessionsChanged(listener: (sessions: Session[]) => void): () => void
  /** Der Verlauf einer Session aus ihrem Transkript, für die Leseansicht. */
  history(sessionId: string): Promise<HistoryEntry[]>
  /** Je eine Übersicht für die zuletzt geöffneten Umgebungen. */
  sessionOverviews(): Promise<SessionOverviews>
  /** Meldet jeden neuen Stand. Gibt eine Funktion zum Abmelden zurück. */
  onSessionOverviewsChanged(listener: (overviews: SessionOverviews) => void): () => void
  /**
   * Startet eine neue Session in der Umgebung dieses Fensters. Mit `request`
   * gilt die Eingabe aus dem Dialog, und die App merkt sie sich. Ohne ist es
   * der Schnellstart mit den gemerkten Werten.
   */
  startSession(request?: NewSessionRequest): Promise<StartSessionResult>
  /**
   * Setzt eine Session fort, die nirgends läuft. Bei `resumed` hängt dieses
   * Fenster sie danach mit `attachTerminal` an. Läuft sie schon im Hintergrund,
   * ist das Ergebnis ebenfalls `resumed`.
   */
  resumeSession(sessionId: string): Promise<ResumeSessionResult>
  /**
   * Beendet eine Session mit Ort *App* oder *Hintergrund*. Beim Status *läuft*
   * fragt die App vorher nach. Scheitert es, meldet sie das selbst. `true`: Die
   * Session läuft nicht mehr.
   */
  stopSession(sessionId: string, title: string): Promise<boolean>
  /**
   * Gibt der Session einen neuen Namen: in ihrem Terminal in der App mit
   * `/rename`, oder, wenn sie nirgends läuft, über das Agent SDK.
   */
  renameSession(sessionId: string, name: string): Promise<RenameSessionResult>
  /** Zeigt das Rechtsklick-Menü einer Kachel. */
  showSessionMenu(sessionId: string, entries: SessionMenuEntry[]): void
  onSessionMenuChosen(listener: (choice: SessionMenuChoice) => void): () => void
  /** Meldet, dass „Neue Session“ im Menü gewählt wurde. */
  onNewSessionRequested(listener: () => void): () => void
  /** Meldet, dass im Menü der Dialog „Neue Session“ gewählt wurde. */
  onNewSessionDialogRequested(listener: () => void): () => void
  /** Womit der Dialog beginnt. */
  newSessionForm(): Promise<NewSessionForm>
  /** Die wählbaren Startordner der Umgebung. */
  newSessionFolders(): Promise<FolderList>
  /**
   * Was bei diesem Startordner ohne Schalter nach den Claude-Einstellungen
   * gälte. `model` ist die Wahl im Dialog: Der Effort kann davon abhängen.
   */
  claudeDefaults(folder: string, model?: Model): Promise<ClaudeDefaults>
  /**
   * Ist die Session in einem anderen Fenster offen, kommt dieses nach vorn und
   * zeigt sie. Dann ist das Ergebnis `true`.
   */
  showTerminalElsewhere(sessionId: string): Promise<boolean>
  /** Meldet, dass dieses Fenster die offene Session zeigen soll. */
  onShowTerminal(listener: (sessionId: string) => void): () => void
  /**
   * Hängt die App an die Session an. Die Ausgabe kommt über `onTerminalData`,
   * darum vorher dort anmelden. `false` heißt: Ein anderes Fenster hat sie
   * schon offen.
   */
  attachTerminal(sessionId: string, size: TerminalSize): Promise<boolean>
  writeTerminal(sessionId: string, data: string): void
  resizeTerminal(sessionId: string, size: TerminalSize): void
  /** Meldet nur die Ausgabe dieser Session. */
  onTerminalData(sessionId: string, listener: (output: TerminalData) => void): () => void
  onTerminalExit(listener: (exit: TerminalExit) => void): () => void
  /** Meldet, wenn der Hauptprozess wissen will, was ein Terminal zeigt. */
  onReadTerminalScreen(listener: (request: TerminalScreenRequest) => void): () => void
  /** Die Antwort darauf. */
  sendTerminalScreen(requestId: number, screen: TerminalScreen): void
  /**
   * Die Ordner, die der Explorer gerade zeigt, relativ zur Umgebung. Für jeden
   * neuen kommt sein Inhalt über `onExplorerListing`, danach bei jeder
   * Änderung. Dort vorher anmelden.
   */
  showExplorerFolders(folders: string[]): void
  onExplorerListing(listener: (listing: ExplorerListing) => void): () => void
  /**
   * Zeigt das Rechtsklick-Menü einer Datei oder eines Ordners. `canInsert`:
   * „In Session einfügen“ ist wählbar. Wählt man es, kommt der Pfad über
   * `onExplorerInsertChosen` zurück, sofern es den Eintrag noch gibt.
   */
  showExplorerMenu(path: string, canInsert: boolean): Promise<void>
  onExplorerInsertChosen(listener: (path: string) => void): () => void
  /**
   * Die Datei in der Vorschau einer Hälfte, relativ zur Umgebung, oder keine.
   * Ihr Inhalt kommt über `onPreviewUpdate`, danach bei jeder Änderung. Dort
   * vorher anmelden.
   */
  showPreview(slot: PreviewSlot, path?: string): void
  onPreviewUpdate(listener: (update: PreviewUpdate) => void): () => void
  /** Öffnet die Datei im Standardprogramm. Scheitert es, kommt der Grund. */
  openFile(path: string): Promise<string | undefined>
  /**
   * Schreibt den Text in die Datei der Umgebung. `expectedHash` ist der Stand,
   * den der Editor geladen hat (`null`: Die Datei sollte fehlen). Hat sie sich
   * seitdem geändert, schreibt die App nichts, außer `overwrite`.
   */
  saveFile(
    path: string,
    text: string,
    expectedHash: string | null,
    overwrite: boolean
  ): Promise<SaveResult>
  /** Meldet, dass im Menü „Speichern“ gewählt wurde, auch mit dem Kürzel. */
  onSaveRequested(listener: () => void): () => void
  /** Ob „Automatisch speichern“ an ist. Gilt für die ganze App. */
  autoSave(): Promise<boolean>
  /** Meldet jede Änderung des Schalters, auch aus einem anderen Fenster. */
  onAutoSaveChanged(listener: (on: boolean) => void): () => void
  /**
   * Der Hauptprozess will das Fenster schließen oder die App beenden und fragt,
   * ob das geht. Die Antwort kommt mit `answerLeave`.
   */
  onLeaveRequested(listener: (requestId: number) => void): () => void
  answerLeave(requestId: number, allowed: boolean): void
  /** Holt das Fenster nach vorn, etwa weil es eine Rückfrage zeigt. */
  focusWindow(): void
  /** Meldet, dass im Menü „Datei suchen“ gewählt wurde, auch mit dem Kürzel. */
  onFileSearchRequested(listener: () => void): () => void
  /**
   * Liest alle Dateien der Umgebung. Sie kommen in Stücken über `onFileList`,
   * darum vorher dort anmelden. Eine frühere Liste dieses Fensters endet.
   */
  startFileSearch(searchId: number): void
  stopFileSearch(): void
  onFileList(listener: (chunk: FileSearchChunk) => void): () => void
}
