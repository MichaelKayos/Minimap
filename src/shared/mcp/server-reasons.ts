/**
 * Die Gründe der Server „extensions“ und „inbox“ (mcp-server/04, 05), getrennt von `./monitor.ts`: Die Texte der
 * Oberfläche lesen nur diese; über den Katalog der Agenten-API erreichten sie jede Kern-Erweiterung.
 */
import { INBOX_TOOL_REASONS } from '../agent-inbox/reasons'
import { EXTENSION_TOOL_REASONS } from '../extension-tools/tools'

/**
 * Warum ein Aufruf scheiterte. Die Werkzeuggründe der Spec (`folder-missing`, `folder-unexpanded`, `folder-not-open`,
 * Q18) stehen hier; jeder
 * andere Fehler eines Werkzeugs ist `tool-failed`, ein Wurf `call-failed`. Dazu die Gründe der Server: „extensions“
 * (mcp-server/04) mit `EXTENSION_TOOL_REASONS`, darunter `unknown-tool`, und die Inbox (mcp-server/05) mit
 * `INBOX_TOOL_REASONS`, dieselben wie über stdio (`unauthorized` heißt dort: Verbindung nicht freigegeben), und
 * `minimap` (agenten-zugriff/14): `MCP_CALL_REASONS` nimmt die Gründe der Agenten-API aus ihrem Katalog.
 */
export const SERVER_REASONS = [
  'folder-missing',
  'folder-unexpanded',
  'folder-not-open',
  'tool-failed',
  'call-failed',
  ...EXTENSION_TOOL_REASONS,
  ...INBOX_TOOL_REASONS
] as const

/** Ausgang eines Aufrufs an „extensions“ oder „inbox“. */
export type McpServerOutcome = 'ok' | (typeof SERVER_REASONS)[number]
