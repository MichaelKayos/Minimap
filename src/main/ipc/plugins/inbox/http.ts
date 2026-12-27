/**
 * Die Inbox am MCP-Endpunkt (mcp-server/05, Spec Q1, Q5, Q15, Q18, ADR 0020): hängt den Server `/mcp/inbox` ein,
 * solange sein Schalter (`mcpServerInbox`) an ist und die Inbox läuft. Jeder Aufruf geht über eine eigene Verbindung
 * an den Koordinator der App; solange die App läuft, ist er nach ADR 0020 der eine Schreiber, ein gleichzeitig
 * verbundener stdio-Prozess reicht seine Befehle an ihn weiter. Offen ist eine Umgebung, solange ein Fenster sie zeigt.
 * Aus, mit der Inbox abgeschaltet oder beim Beenden enden die Verbindungen des Servers.
 */
import { inboxMcpTools, type InboxCoordinator } from '../../../agent-inbox'
import { mountWhileOn, type McpEndpoint } from '../../../mcp-endpoint'
import type { Disposable } from '../../../ports/disposable'
import type { InboxHttpParts, InboxHttpServer } from '../../../ports/inbox-host'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { Settings } from '../../../settings'
import { pathPlatformFor } from '../../../../shared/path-containment'

interface InboxHttpWiring {
  server: (parts: InboxHttpParts) => InboxHttpServer
  coordinator: Pick<InboxCoordinator, 'connect'>
  endpoint: Pick<McpEndpoint, 'mount'>
  settings: Pick<Settings, 'get' | 'onSet'>
  registry: Pick<WindowRegistry, 'environmentPages'>
  platform: string
}

export function serveInboxOverHttp(parts: InboxHttpWiring): Disposable {
  const server = parts.server({
    tools: inboxMcpTools,
    environments: () => parts.registry.environmentPages().map(({ environment }) => environment.path),
    platform: pathPlatformFor(parts.platform),
    connect: (context, identity) => parts.coordinator.connect(context, identity)
  })
  return mountWhileOn({
    endpoint: parts.endpoint,
    settings: parts.settings,
    key: 'mcpServerInbox',
    name: 'inbox',
    server,
    unmounted: () => server.dispose()
  })
}
