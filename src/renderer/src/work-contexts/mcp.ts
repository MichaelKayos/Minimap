/**
 * Der lokale MCP-Zugang in der Rechteansicht (M15, Ticket 69): je Terminal-Session ihre jüngste
 * Bindung mit Zustand und den Aktionen, die dieser Zustand zulässt. Neu aktivieren lässt sich nur eine
 * Terminal-Session, die Minimap mit Zugang gestartet hat und die keine wartende oder verbundene
 * Bindung hat; jede andere bekommt den Zugang erst mit einem neuen Start. Native Sessions haben
 * eigene Werkzeuge.
 */
import type { Session } from '../../../shared/session'
import type { McpBinding } from '../../../shared/work-contexts/mcp-access'

interface McpRow {
  binding: McpBinding
  /** Die Session der Bindung, falls sie noch in der Liste steht. */
  session: Session | undefined
  grant: boolean
  revoke: boolean
}

const live = (binding: McpBinding) => binding.state === 'waiting' || binding.state === 'connected'

/** Je Session die jüngste Bindung, die jüngste zuerst. */
export function mcpRows(bindings: readonly McpBinding[], sessions: readonly Session[]): McpRow[] {
  const latest = new Map<string, McpBinding>()
  for (const binding of bindings) {
    const known = latest.get(binding.session)
    if (!known || binding.created >= known.created) latest.set(binding.session, binding)
  }
  return [...latest.values()]
    .sort((a, b) => b.created - a.created)
    .map((binding) => ({
      binding,
      session: sessions.find((session) => session.id === binding.session),
      grant: binding.state === 'connected',
      revoke: live(binding)
    }))
}

/** Terminal-Sessions ohne lebende Bindung; `ready`: mit Zugang gestartet, also neu aktivierbar. */
export function mcpCandidates(
  bindings: readonly McpBinding[],
  sessions: readonly Session[]
): { session: Session; ready: boolean }[] {
  const bound = new Set(bindings.filter(live).map((binding) => binding.session))
  const started = new Set(bindings.map((binding) => binding.session))
  return sessions
    .filter((session) => session.kind !== 'native' && !session.archived && !bound.has(session.id))
    .map((session) => ({ session, ready: started.has(session.id) }))
}
