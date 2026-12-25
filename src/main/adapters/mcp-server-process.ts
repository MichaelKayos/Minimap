/**
 * Ein MCP-Prozess „studio“, „extensions“, „minimap“, „work-contexts“ oder „folder“ an stdin und stdout dieses
 * Prozesses (Spec-Review P1-9), mit seiner Umgebung aus der Datei für `--mcp-config`. Gestartet vom Server-Modus der
 * App (`src/main/app/mcp-server-mode.ts`).
 */
import { PassThrough, type Readable } from 'node:stream'
import type { McpServerKind } from '../../shared/mcp/server-switch'
import type { ToolRegistry } from '../ports/local-tools'
import { processInput } from './process-input'

/**
 * Reicht die Eingabe unverändert weiter und meldet auf stderr, wenn sie endet, bevor ein Byte kam, oder mit einem
 * Fehler abbricht. Ohne diese Zeile endet ein Server ohne Eingabe still mit Code 0 (so zeigte es die CI unter Windows,
 * bevor `processInput` den Griff selbst las); stderr darf der Client als Protokoll lesen.
 */
export function watchedInput(input: Readable, warn: (line: string) => void): Readable {
  let received = 0
  const output = new PassThrough()
  input.on('data', (chunk: Buffer | string) => {
    received += chunk.length
    output.write(chunk)
  })
  input.once('end', () => {
    if (received === 0) warn('Minimap-MCP-Server: Die Eingabe (stdin) endete, bevor eine Nachricht kam.\n')
    output.end()
  })
  input.once('error', (error: NodeJS.ErrnoException) => {
    warn(`Minimap-MCP-Server: Die Eingabe (stdin) brach ab (${error.code ?? error.name}).\n`)
    output.end()
  })
  return output
}

/** Betreibt den Server dieser Art, bis seine Eingabe endet; `folderTools` gibt „folder“ seine Werkzeuge, zum Schreiben mit den Ordnern aus `core.hooksPath`. */
export async function serveMcpOnProcess(
  kind: McpServerKind,
  folderTools: (hooks: readonly string[] | undefined) => ToolRegistry
): Promise<void> {
  const stdin = watchedInput(processInput(), (line) => void process.stderr.write(line))
  const io = { env: process.env, stdin, write: (text: string) => void process.stdout.write(text) }
  if (kind === 'studio') {
    const { runStudioServer } = await import('./studio-tool/server-run')
    await runStudioServer({ ...io, pid: process.pid, ppid: process.ppid, cwd: process.cwd() })
  } else if (kind === 'minimap') {
    const { runAgentApiStdio } = await import('./agent-api-stdio/serve')
    await runAgentApiStdio({ ...io, cwd: process.cwd() })
  } else if (kind === 'work-contexts') {
    const { runWorkContextServer } = await import('./work-context-mcp/server-run')
    await runWorkContextServer({
      env: process.env,
      stdin,
      stdout: process.stdout,
      pid: process.pid,
      ppid: process.ppid,
      cwd: process.cwd()
    })
  } else if (kind === 'folder') {
    const { runFolderToolsServer } = await import('./folder-tools/server-run')
    await runFolderToolsServer(io, folderTools)
  } else {
    const { runExtensionToolsServer } = await import('./extension-tools/server-run')
    await runExtensionToolsServer(io)
  }
}
