// Einstieg des Hauptprozesses. Alles Weitere steht in `app/compose.ts`.
import { compose } from './app/compose'
import { hostParts, hostShell } from './app/host-parts'
import { readEnv } from '../shared/env-catalog'
import { mcpServerKind } from '../shared/mcp/server-switch'

const mcpServer = mcpServerKind(process.argv)

if (mcpServer) {
  // `claude` startet die App als MCP-Prozess (Spec-Review P1-9): nur der stdio-Server, kein Fenster.
  void import('./app/mcp-server-mode')
    .then(({ runMcpServer }) => runMcpServer(mcpServer))
    .then(
      (code) => hostShell.exit(code),
      () => hostShell.exit(1)
    )
} else if (process.argv.includes('--qualify-session-storage')) {
  // Die Paketprobe öffnet weder ein Fenster noch die produktiven App-Daten.
  void import('./app/qualify-session-storage')
    .then(({ qualifyStorage }) => qualifyStorage(readEnv(process.env).values.MINIMAP_QUALIFICATION))
    .then(
      (code) => hostShell.exit(code),
      () => hostShell.exit(1)
    )
} else compose(hostParts(), hostShell)
