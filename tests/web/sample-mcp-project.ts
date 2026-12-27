/**
 * Die Einrichtung im Projekt für `npm run dev:web` und die Clickdummys (mcp-server/08): `.mcp.json` fehlt, „Einrichten …“
 * zeigt den Diff der neuen Datei. Der Eintrag steht wie im Hauptprozess (`src/main/mcp-endpoint/project/mcp-json.ts`).
 */
import type { ProjectSetupStatus } from '../../src/shared/mcp/project-setup'
import { lineDiff } from '../../src/shared/util/line-diff'

const entry = (server: string) => ({
  type: 'http',
  url: `http://127.0.0.1:\${MINIMAP_MCP_PORT:-47615}/mcp/${server}`,
  headers: { Authorization: 'Bearer ${MINIMAP_MCP_TOKEN}', 'X-Minimap-Folder': '${PWD}' }
})

/** Der Text von `.mcp.json` mit beiden eigenen Einträgen. */
const sampleMcpJson = (): string =>
  `${JSON.stringify({ mcpServers: { 'minimap-extensions': entry('extensions'), 'minimap-inbox': entry('inbox') } }, null, 2)}\n`

export function sampleProjectStatus(): ProjectSetupStatus {
  return {
    files: [
      {
        file: '.mcp.json',
        state: 'ready',
        exists: false,
        version: 'v0',
        entries: { extensions: 'missing', inbox: 'missing' },
        setUp: lineDiff('', sampleMcpJson()),
        remove: null
      }
    ]
  }
}
