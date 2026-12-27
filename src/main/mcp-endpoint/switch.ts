/**
 * Der Schalter je Server am MCP-Endpunkt (mcp-server/04, 05, Spec Q5): Solange die Einstellung an ist, hängt der
 * Server an seinem Pfad; aus hängt ihn aus. Dann bekommen neue Anfragen `server-disabled`, und seine offenen
 * Verbindungen enden (`McpEndpoint.mount`). `unmounted` räumt nach dem Aushängen auf, was der Server je Sitzung hält.
 */
import type { McpServerName } from '../../shared/mcp/endpoint'
import type { SettingKey } from '../../shared/settings'
import type { Disposable } from '../ports/disposable'
import type { McpToolServer } from '../ports/mcp-endpoint'
import type { McpEndpoint } from './endpoint'

/** Die Schalter der Server, die nach außen gehen (Q2). */
type McpServerSwitch = 'mcpServerExtensions' | 'mcpServerInbox' | 'mcpServerMinimap'

interface SwitchParts {
  endpoint: Pick<McpEndpoint, 'mount'>
  settings: { get(key: McpServerSwitch): boolean; onSet(listener: (key: SettingKey) => void): () => void }
  key: McpServerSwitch
  name: McpServerName
  server: McpToolServer
  unmounted?(): void
}

export function mountWhileOn(parts: SwitchParts): Disposable {
  let mounted: Disposable | undefined
  function unmount(): void {
    mounted?.dispose()
    mounted = undefined
    parts.unmounted?.()
  }
  function follow(): void {
    const on = parts.settings.get(parts.key)
    if (on && !mounted) mounted = parts.endpoint.mount(parts.name, parts.server)
    if (!on && mounted) unmount()
  }
  follow()
  const unsubscribe = parts.settings.onSet((key) => {
    if (key === parts.key) follow()
  })
  return {
    dispose() {
      unsubscribe()
      unmount()
    }
  }
}
