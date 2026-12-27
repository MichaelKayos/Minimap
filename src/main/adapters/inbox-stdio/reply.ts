/**
 * Das gemeinsame Protokoll der Inbox nach außen (ADR 0020, „Gemeinsames Protokoll“; mcp-server/05): Name und Version
 * des Servers und die Form jeder Antwort, für stdio (`./transport.ts`) und `/mcp/inbox` (`./http-server.ts`). Werkzeuge
 * und Schemas kommen aus dem Kern (`inboxMcpTools`), die Gründe aus `INBOX_TOOL_REASONS`; beide Wege geben jeden
 * Aufruf an dieselbe Verbindung zum Koordinator (`InboxConnection.request`).
 */
import * as v from 'valibot'
import { INBOX_TOOL_REASONS } from '../../../shared/agent-inbox/reasons'
import { inboxSummary } from './summary'

export const INBOX_SERVER = { name: 'minimap-inbox', version: '2.0.0' } as const

/** Ein Werkzeug, wie der Kern es beschreibt (`inboxMcpTools`). */
export interface InboxToolDescriptor {
  name: string
  description: string
  inputSchema: object
}

const response = v.union([
  v.strictObject({ value: v.unknown() }),
  v.strictObject({ reason: v.picklist(INBOX_TOOL_REASONS) })
])

/** Die Antwort des Koordinators als MCP-Ergebnis; was nicht ins Protokoll passt, ist `unavailable`. */
export function inboxReply(result: unknown) {
  const parsed = v.safeParse(response, result)
  const data = parsed.success ? parsed.output : { reason: 'unavailable' as const }
  const error = 'reason' in data
  return { isError: error, structured: data, text: error ? data.reason : inboxSummary(data.value) }
}
