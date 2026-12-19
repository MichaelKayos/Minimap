/**
 * Port „MCP-Zugang für Arbeitsstände“ (M15, Ticket 69): die lokale Pipe, an der der MCP-Prozess
 * sein Token einlöst und seine Aufrufe schickt, die Datei für `--mcp-config` in einem privaten
 * Ordner der App-Daten und wie ein Terminal-Agent den MCP-Prozess startet. Dieselbe Form wie das
 * Studio-Werkzeug (`StudioToolHost`), mit eigenem Prozess und eigenem Ordner. Nichts davon liegt
 * außerhalb der App-Daten; Konfiguration eines Anbieters ändert der Port nie. Entschieden wird im
 * Gateway (`src/main/work-contexts/mcp-access.ts`), nicht hier.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { McpServerCommand } from '../../shared/work-contexts/mcp-access'
import type { StudioPipeListener, StudioPipePeer } from './studio-tool'

export interface WorkContextMcpHost {
  /** Wie ein Terminal-Agent den MCP-Prozess startet; `undefined`, wenn dieser Build keinen starten kann. */
  server: McpServerCommand | undefined
  /** Lauscht an einer lokalen Pipe nur für den eigenen Nutzer (wie `StudioToolHost.listen`). */
  listen(accept: () => StudioPipePeer): Promise<StudioPipeListener | Refused<'failed'>>
  /** Schreibt die Datei für `--mcp-config` unter einem festen Pfad je `key`: Ordner 0700, Datei 0600. */
  writeConfig(key: string, text: string): Promise<AbsolutePath | Refused<'failed'>>
  removeConfig(key: string): Promise<void>
}
