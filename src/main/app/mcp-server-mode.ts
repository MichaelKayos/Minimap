/**
 * Die App als MCP-Prozess (Spec-Review P1-9): Mit `--minimap-mcp-server=<art>` (`src/shared/mcp/server-switch.ts`)
 * betreibt das Programm der App nur den stdio-Server „studio“, „extensions“, „minimap“, „work-contexts“ oder „folder“,
 * wie `claude` ihn aus `--mcp-config` startet (Codex aus dem `config` des Threads). Kein Zusammenbau, kein Fenster, kein Tray, keine Sperre der einzigen
 * Instanz; der Server spricht wie vorher über die Pipe mit dem laufenden Kern. Das Ende der Eingabe beendet den Prozess (`hostShell.exit` im Einstieg).
 */
import { app } from 'electron'
import { serveMcpOnProcess } from '../adapters/mcp-server-process'
import { environmentFiles } from '../adapters/node-files/text-files'
import { ripgrepFolderSearch } from '../adapters/ripgrep/folder-search'
import { createToolRegistry, folderTools, folderWriteTools } from '../local-agent'
import type { McpServerKind } from '../../shared/mcp/server-switch'

/**
 * stdout gehört dem JSON-RPC-Strom: Im stdio-Transport von MCP darf der Server dort nichts schreiben, was keine
 * gültige Nachricht ist, und `claude` liest jede Zeile als Nachricht. Konsolenausgaben, die sonst auf stdout gingen
 * (etwa aus einer Bibliothek), gehen deshalb nach stderr, das der Client als Protokoll lesen darf.
 */
function keepStdoutForProtocol(): void {
  for (const level of ['log', 'info', 'debug', 'dir'] as const) console[level] = console.error
}

/** Betreibt den Server dieser Art, bis seine Eingabe endet; liefert den Code für das Ende. */
export async function runMcpServer(kind: McpServerKind): Promise<number> {
  keepStdoutForProtocol()
  // Kein Symbol im Dock, keine GPU: Der Prozess zeigt nichts.
  app.dock?.hide()
  app.disableHardwareAcceleration()
  await serveMcpOnProcess(kind, (hooks) =>
    createToolRegistry([
      ...folderTools({ files: environmentFiles, search: ripgrepFolderSearch }),
      ...(hooks ? folderWriteTools(environmentFiles, hooks) : [])
    ])
  )
  return 0
}
