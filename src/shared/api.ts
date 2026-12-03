import type { ClaudeCheckResult } from './claude-check'
import type { ApiOf } from './contract/define'
import type { environments } from './contract/environments'
import type { newSession } from './contract/new-session'
import type { sessions } from './contract/sessions'
import type { terminal } from './contract/terminal'
import type { Environment } from './environment'
import type { ExplorerListing, FileSearchChunk, PreviewSlot, PreviewUpdate } from './explorer'
import type { HostInfo } from './host'
import type { TerminalData } from './terminal'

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
  readonly terminal: ApiOf<typeof terminal> & {
    /** Meldet nur die Ausgabe dieser Session. */
    onData(sessionId: string, listener: (output: TerminalData) => void): () => void
  }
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
