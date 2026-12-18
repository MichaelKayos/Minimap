/**
 * Einstieg des MCP-Prozesses „studio“ (design-studio/24): ein eigenes Skript
 * im Build (`?modulePath` in `host.ts`), das `claude` über die Datei aus
 * `--mcp-config` startet. Nur Node, kein Electron. Endet mit seiner Eingabe.
 */
import { runStudioServer } from './server-run'

void runStudioServer({
  env: process.env,
  stdin: process.stdin,
  write: (text) => process.stdout.write(text),
  pid: process.pid,
  ppid: process.ppid,
  cwd: process.cwd()
}).finally(() => process.exit(0))
