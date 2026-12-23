/**
 * Der MCP-Prozess „extensions“ (erweiterungen/17, Q35, Q36, Architektur §10): Werkzeuge für einen Agenten, der eine
 * Erweiterung baut. Ordner, Vorlage und Grant kommen aus der Umgebung, die die App in die Datei für `--mcp-config`
 * schrieb; kein Werkzeug nimmt einen Pfad. Er startet keine Session, schreibt in kein Terminal und setzt nie
 * Vertrauen (Q36: nach einem Bau fragt das Fenster neu).
 *
 * `reload_extension`, `extension_status`, `events_since` und die laufenden Erweiterungen in `list_events` fragen über
 * das Gateway den Kern (`./ask-app.ts`); alles andere geht ohne App. Die Werkzeuge selbst stehen in `./toolset.ts`, geteilt mit
 * dem Weg über den MCP-Endpunkt (mcp-server/04).
 */
import {
  EXTENSION_FOLDER_VARIABLE,
  EXTENSION_GRANT_VARIABLE,
  EXTENSION_TEMPLATE_VARIABLE
} from '../../../shared/extension-tools/tools'
import { answerMcpLine } from '../../../shared/mcp/stdio-server'
import { serveMcpLines, type McpLineIo } from '../mcp-lines'
import { askApp } from './ask-app'
import { extensionFolder } from './folder'
import type { RunBuild } from './offline'
import { callExtensionTool, EXTENSION_TOOLS_SERVER_NAME, extensionToolList, type AskApp } from './toolset'

interface ServerIo extends McpLineIo {
  env: Readonly<Record<string, string | undefined>>
  /** Nur im Test ersetzt. */
  run?: RunBuild
}

export async function runExtensionToolsServer(io: ServerIo): Promise<void> {
  const resolved = extensionFolder(io.env[EXTENSION_FOLDER_VARIABLE])
  const grant = io.env[EXTENSION_GRANT_VARIABLE]
  const ask: AskApp = (op, since) => askApp(grant, op, since)
  const context = { place: () => resolved, template: io.env[EXTENSION_TEMPLATE_VARIABLE], ask, run: io.run }
  const call = (tool: string, input: unknown) => callExtensionTool(tool, input, context)
  await serveMcpLines(io, (line) =>
    answerMcpLine(line, { name: EXTENSION_TOOLS_SERVER_NAME, tools: extensionToolList, call })
  )
}
