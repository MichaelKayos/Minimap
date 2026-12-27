/**
 * Port „Studio-Werkzeug“ (design-studio/24, S10, Spike 06 §3): die lokale Pipe,
 * an der der MCP-Prozess „studio“ sein Token einlöst und seine Aufrufe
 * schickt, die Dateien für `--mcp-config` in einem privaten Ordner der
 * App-Daten und wie `claude` den MCP-Prozess startet. Entschieden wird im
 * Gateway (`src/main/studio/tool-gateway.ts`), nicht hier. Derselbe Host trägt
 * mit eigenem Präfix auch die Dateien je Session für `minimap` (agenten-zugriff/27).
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { StudioServerCommand } from '../../shared/studio/studio-tool'
import type { Disposable } from './disposable'

/** Eine Verbindung an der Pipe, aus Sicht des Gateways. */
export interface StudioPipePeer {
  /** Eine Zeile, als JSON gelesen (`undefined`, wenn sie keines war); die Antwort geht als Zeile zurück. */
  receive(message: unknown): Promise<object>
  /** Die Verbindung ist zu, von welcher Seite auch immer. */
  closed(): void
}

/** Die Pipe, solange sie lauscht. `address`: wie der MCP-Prozess sie erreicht. */
export interface StudioPipeListener extends Disposable {
  address: string
}

/** Die Dateien für `--mcp-config` in einem privaten Ordner der App-Daten. */
export type ToolConfigFiles = Pick<LocalToolHost, 'writeConfig' | 'removeConfig' | 'clearConfigs'>

export interface LocalToolHost {
  /** Wie `claude` den MCP-Prozess startet; `undefined`, wenn dieser Build keinen starten kann. */
  server: StudioServerCommand | undefined
  /**
   * Lauscht an einer lokalen Pipe. macOS und Linux: ein Socket 0600 in einem Ordner 0700, nur
   * für den eigenen Nutzer. Windows: `\\.\pipe\minimap-studio-<uuid>` mit der Vorgabe-Zugriffsliste
   * (voller Zugriff für den eigenen Nutzer, System und Administratoren, für alle anderen nur Lesen);
   * Node kann sie nicht enger setzen. Ausweis ist dort das einmalige Token (32 Zufallsbytes), nicht
   * die Pipe; der zufällige Name und die erste Instanz (`FILE_FLAG_FIRST_PIPE_INSTANCE`, libuv)
   * verhindern, dass ein anderer Prozess die Pipe vorher belegt. Je Verbindung ein
   * `StudioPipePeer`; die Antworten einer Verbindung gehen in der Reihenfolge der Anfragen zurück.
   */
  listen(accept: () => StudioPipePeer): Promise<StudioPipeListener | Refused<'failed'>>
  /** Schreibt die Datei für `--mcp-config` unter einem festen Pfad je `key`: Ordner 0700, Datei 0600. */
  writeConfig(key: string, text: string): Promise<AbsolutePath | Refused<'failed'>>
  removeConfig(key: string): Promise<void>
  /**
   * Löscht alle Dateien des Ordners, etwa Reste eines abgestürzten Programmlaufs; mit `prefix` nur die, deren Schlüssel
   * so beginnt. Wirft nie.
   */
  clearConfigs(prefix?: string): Promise<void>
}
