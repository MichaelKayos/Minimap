// Einstieg des Hauptprozesses. Alles Weitere steht in `app/compose.ts`.
import { compose } from './app/compose'
import { hostParts, hostShell, prepareAutopilotProcess } from './app/host-parts'
import { readEnv } from '../shared/env-catalog'
import { asksForMcpServer, mcpServerKind } from '../shared/mcp/server-switch'

const mcpServer = mcpServerKind(process.argv)

const args = process.argv.filter((arg) => arg !== '--ozone-platform=headless').slice(hostShell.info().packaged ? 1 : 2)
if (args[0] === 'ecs') {
  // Dasselbe Programm wie `minimap`: Es fragt das Tor der laufenden App und öffnet kein Fenster (studio-ecs/35).
  const { locale } = Intl.DateTimeFormat().resolvedOptions()
  void import('./app/minimap-cli')
    .then(({ runMinimapCli }) => runMinimapCli({ argv: args, env: process.env, cwd: process.cwd(), locale }))
    .then(({ stdout, stderr, exitCode }) =>
      process.stdout.write(stdout, () => process.stderr.write(stderr, () => hostShell.exit(exitCode)))
    )
    .catch(() => hostShell.exit(1))
} else if (args[0] === 'autopilot') {
  prepareAutopilotProcess()
  void import('./app/autopilot-cli')
    .then(({ autopilotCommand }) =>
      autopilotCommand(hostParts(), hostShell, args.slice(1), (line) => process.stdout.write(line + '\n'))
    )
    .then(
      (code) => hostShell.exit(code),
      () => hostShell.exit(1)
    )
} else if (mcpServer) {
  // `claude` startet die App als MCP-Prozess (Spec-Review P1-9): nur der stdio-Server, kein Fenster.
  void import('./app/mcp-server-mode')
    .then(({ runMcpServer }) => runMcpServer(mcpServer))
    .then(
      (code) => hostShell.exit(code),
      () => hostShell.exit(1)
    )
} else if (asksForMcpServer(process.argv)) {
  // Ein alter Eintrag mit einer Art, die es nicht mehr gibt: Der Client sieht einen Server, der nicht startet.
  process.stderr.write('minimap-mcp-server: unknown-kind\n', () => hostShell.exit(1))
} else if (process.argv.includes('--test-remote-control')) {
  void import('./app/test-remote-control')
    .then(({ testRemoteControl }) => testRemoteControl())
    .catch(() => hostShell.exit(1))
} else if (process.argv.includes('--qualify-session-storage')) {
  // Die Paketprobe öffnet weder ein Fenster noch die produktiven App-Daten.
  void import('./app/qualify-session-storage')
    .then(({ qualifyStorage }) => qualifyStorage(readEnv(process.env).values.MINIMAP_QUALIFICATION))
    .then(
      (code) => hostShell.exit(code),
      () => hostShell.exit(1)
    )
} else compose(hostParts(), hostShell)
