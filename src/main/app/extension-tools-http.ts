/**
 * Der Server „extensions“ am MCP-Endpunkt im Zusammenbau (mcp-server/04, Q1, Q5, Q18): hängt ihn unter
 * `/mcp/extensions` ein, solange sein Schalter (`mcpServerExtensions`) an ist. Aus hängt ihn aus: Neue Anfragen
 * bekommen `server-disabled`, offene Verbindungen dieses Servers enden (`McpEndpoint.mount`). Offen ist eine
 * Umgebung, solange ein Fenster sie zeigt (`WindowRegistry.environmentPages`). Die eine Erweiterung fragt er die
 * Werkzeuge des Kerns (`ExtensionToolAnswers.atEndpoint`). Den Adapter wählen die Teile der App (`host-parts.ts`), wie bei
 * der Inbox. Der stdio-Weg für eigene Sessions bleibt davon unberührt (Q6).
 */
import type { ExtensionToolAnswers } from '../ipc/plugins/extension-tool-answers'
import { mountWhileOn, type McpEndpoint } from '../mcp-endpoint'
import type { Disposable } from '../ports/disposable'
import type { ExtensionToolsHttpParts, McpToolServer } from '../ports/mcp-endpoint'
import type { WindowRegistry } from '../ports/window-registry'
import type { Settings } from '../settings'
import type { PathPlatform } from '../../shared/path-containment'

interface ExtensionToolsHttpWiring {
  /** Der Adapter aus den Teilen der App (`ExtensionHostAppParts.httpServer`). */
  server: (parts: ExtensionToolsHttpParts) => McpToolServer
  endpoint: Pick<McpEndpoint, 'mount'>
  settings: Pick<Settings, 'get' | 'onSet'>
  tools: Pick<ExtensionToolAnswers, 'atEndpoint'>
  registry: Pick<WindowRegistry, 'environmentPages'>
  platform: PathPlatform
  /** `packages/extension-api/template` aus dem Paket der App. */
  template: string
}

/**
 * Was die Werkzeuge „extensions“ außerhalb einer eigenen Session brauchen: am Endpunkt und im Prozess für die
 * Schleife von Ollama (ollama-integration/10). Offen ist eine Umgebung, solange ein Fenster sie zeigt.
 */
export function extensionToolsServed(
  parts: Pick<ExtensionToolsHttpWiring, 'tools' | 'registry' | 'platform' | 'template'>
): ExtensionToolsHttpParts {
  return {
    template: parts.template,
    environments: () => parts.registry.environmentPages().map(({ environment }) => environment.path),
    platform: parts.platform,
    target: (environment) => parts.tools.atEndpoint(environment)
  }
}

export function serveExtensionToolsOverHttp(parts: ExtensionToolsHttpWiring): Disposable {
  const server = parts.server(extensionToolsServed(parts))
  return mountWhileOn({
    endpoint: parts.endpoint,
    settings: parts.settings,
    key: 'mcpServerExtensions',
    name: 'extensions',
    server
  })
}
