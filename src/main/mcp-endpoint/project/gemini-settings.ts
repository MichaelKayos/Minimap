/**
 * Das Format `.gemini/settings.json` von Gemini CLI (mcp-server/11, Q11, Q13, ADR 0028): dieselben eigenen Einträge
 * unter `mcpServers` wie in `.mcp.json` (`mcp-json.ts`). Gemini CLI erweitert beim Laden `$VAR`, `${VAR}` und
 * `${VAR:-vorgabe}` in jedem Text der Einstellungen, also auch in `url` und `headers`; `url` mit `"type": "http"` ist
 * Streamable HTTP. Gemini CLI liest die Datei nur in vertrauten Ordnern.
 *
 * Gemini CLI liest die Datei auch mit Kommentaren (`strip-json-comments`). Minimap liest sie als strenges JSON: Eine
 * Datei mit Kommentaren ist `file-invalid`, und Minimap schreibt nicht hinein, statt die Kommentare zu verlieren.
 */
import { childEntry, ROOT_ENTRY } from '../../../shared/brands'
import { jsonServersFormat } from './mcp-json'

export const geminiSettingsFormat = jsonServersFormat({
  file: '.gemini/settings.json',
  entry: childEntry(ROOT_ENTRY, '.gemini', 'settings.json'),
  folder: childEntry(ROOT_ENTRY, '.gemini')
})
