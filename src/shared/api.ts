import type { ClaudeCheckResult } from './claude-check'
import type { ApiOf } from './contract/define'
import type { environments } from './contract/environments'
import type { newSession } from './contract/new-session'
import type { sessions } from './contract/sessions'
import type { Environment } from './environment'
import type { ExplorerListing, FileSearchChunk, PreviewSlot, PreviewUpdate } from './explorer'
import type { HostInfo } from './host'
import type {
  TerminalData,
  TerminalExit,
  TerminalScreen,
  TerminalScreenRequest,
  TerminalSize
} from './terminal'

/** Was das Preload-Skript der Oberfläche unter `window.minimap` anbietet. */
export interface MinimapApi {
  /** Das System, auf dem die App läuft. Steht beim Laden fest. */
  readonly host: HostInfo
  checkClaude(): Promise<ClaudeCheckResult>
  /** Umgebung dieses Fensters. `null` im Fenster mit der Startseite. */
  windowEnvironment(): Promise<Environment | null>
  /** Öffnet die Startseite oder holt ihr Fenster nach vorn. */
  showStartPage(): Promise<void>
  readonly environments: ApiOf<typeof environments>
  readonly sessions: ApiOf<typeof sessions>
  readonly newSession: ApiOf<typeof newSession>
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
