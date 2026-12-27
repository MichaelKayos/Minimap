/**
 * Die Werkzeuge der eigenen Schleife für lokale Modelle (ollama-integration/05, ADR 0029): das Register mit
 * geschlossener Menge von Quellen (G8, G13) und Minimaps eigene Werkzeuge (G14). Unabhängig von Ollama; der
 * Zusammenbau (`app/host-parts.ts`) baut je Lauf `createToolRegistry` aus `ownTools(…)`, Minimaps eigenen
 * MCP-Werkzeugen (`minimapTools`, ollama-integration/10) und denen selbst eingetragener MCP-Server (`foreignServers`,
 * ollama-integration/11). Die Schleife (`adapters/ollama/`) kennt nur die Typen der Naht `ports/local-tools.ts`.
 */
import type { EnvironmentFiles } from '../ports/environment-files'
import type { TextSearch } from '../ports/text-search'
import { listDirTool, readFileTool, searchTool } from './read-tools'
import type { LocalTool } from './registry'
import { editFileTool, writeFileTool } from './write-tools'

// Nur, was Zusammenbau und Tests nutzen (fallow).
export { createToolRegistry, defineTool, type ToolResult, type ToolStep } from './registry'
export { folderTools } from './folder-tools'
export { folderWriteTools } from './write-tools'
export { minimapTools } from './minimap-tools'
export { turnTools } from './turn-tools'
export { foreignServers, type ForeignServers } from './foreign-tools'

/** Die eigenen Werkzeuge in der Folge von G14: erst die lesenden ohne Freigabe, dann die schreibenden mit. */
export function ownTools(ports: { files: EnvironmentFiles; search: TextSearch }): LocalTool[] {
  return [
    readFileTool(ports.files),
    listDirTool(ports.files),
    searchTool(ports.files, ports.search),
    editFileTool(ports.files),
    writeFileTool(ports.files)
  ]
}
