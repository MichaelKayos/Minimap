/**
 * Adapter „MCP-Zugang für Arbeitsstände“ (M15, Ticket 69): dieselbe Pipe und dieselben privaten
 * Dateien wie das Studio-Werkzeug (`pipeToolHost`), mit eigenem Ordner in den App-Daten und eigener
 * Pipe. Der MCP-Prozess ist das Programm der App mit dem Startschalter
 * `--minimap-mcp-server=work-contexts` (`src/shared/mcp/server-switch.ts`), auch im ausgelieferten Paket.
 */
import type { WorkContextMcpHost } from '../../ports/work-context-mcp'
import { pipeToolHost, type HostOptions } from '../studio-tool/host'

export function workContextMcpHost(options: HostOptions): WorkContextMcpHost {
  return pipeToolHost(options, { kind: 'work-contexts', prefix: 'minimap-work-contexts' })
}
