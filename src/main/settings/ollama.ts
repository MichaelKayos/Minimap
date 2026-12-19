/**
 * Port und `num_ctx` je Modell für den Adapter von Ollama aus den Einstellungen (ollama-integration/09, G5, G7). Bei
 * jedem Aufruf neu gelesen: Ein neuer Port gilt ab der nächsten Anfrage, ein neuer Kontext ab dem nächsten Lauf.
 * `settings` als Funktion: Der Zusammenbau baut den Adapter, bevor es die Einstellungen gibt.
 */
import type { AbsolutePath } from '../../shared/brands'
import { mcpServersFor, type McpServer } from '../../shared/local-agent/mcp-servers'
import { ollamaContextOf } from '../../shared/sessions/ollama'
import type { OllamaSettings } from '../ports/ollama-api'
import type { Settings } from './settings'

export function ollamaSettings(settings: () => Pick<Settings, 'get'>): OllamaSettings {
  return {
    port: () => settings().get('ollamaPort'),
    contextLength: (model) => ollamaContextOf(settings().get('ollamaContexts'), model)
  }
}

/**
 * Die MCP-Server für eine Session im Ordner `folder` (ollama-integration/11, G12, G23): nur aus Minimaps
 * Einstellungen, bei jedem Lauf neu gelesen; die des Ordners vor denen für alle Ordner.
 */
export function ollamaMcpServers(settings: () => Pick<Settings, 'get'>): (folder: AbsolutePath) => McpServer[] {
  return (folder) => {
    const store = settings()
    return mcpServersFor(
      { ollamaMcpServers: store.get('ollamaMcpServers'), ollamaFolderMcpServers: store.get('ollamaFolderMcpServers') },
      folder
    )
  }
}
