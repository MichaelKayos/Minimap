/**
 * Der MCP-Prozess `minimap-interactions` (agent-driven-interactions/02) für Node allein, im Test gebündelt
 * (`tests/unit/main/interaction-mcp/server-bundle.testutil.ts`) und vom simulierten Provider wie von `claude`
 * gestartet. In der App betreibt ihn das Programm der App mit `--minimap-mcp-server=interactions`
 * (`src/main/adapters/mcp-server-process.ts`); hier dieselbe Funktion über stdio, ohne Electron.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { runInteractionsServer } from '../../src/main/adapters/interactions-mcp/server-run'

void runInteractionsServer({
  env: process.env,
  transport: new StdioServerTransport(),
  input: process.stdin,
  pid: process.pid,
  ppid: process.ppid,
  cwd: process.cwd()
}).finally(() => process.exit(0))
