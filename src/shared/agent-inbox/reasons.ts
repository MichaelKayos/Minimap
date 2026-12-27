/**
 * Die Gründe, mit denen ein Werkzeug der Inbox ablehnt (ADR 0020, „Gemeinsames Protokoll“): eine Quelle für den
 * Kern (`src/main/agent-inbox/mcp.ts`), beide Wege nach außen (stdio und `/mcp/inbox`, mcp-server/05), den
 * Dateivertrag und die Überwachung des MCP-Endpunkts (`MCP_CALL_REASONS`).
 */
export const INBOX_TOOL_REASONS = [
  'invalid_input',
  'unsupported_version',
  'unauthorized',
  'revoked',
  'missing',
  'conflict',
  'unavailable',
  'busy',
  'expired',
  'limit_reached',
  'uncertain'
] as const
