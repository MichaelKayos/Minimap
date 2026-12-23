/**
 * Der Server „extensions“ am MCP-Endpunkt (mcp-server/04, Spec Q1, Q18, erweiterungen Q35, Q36): dieselben Werkzeuge
 * mit denselben Schemas und Gründen wie über stdio (`./toolset.ts`). Anders ist nur, woher der Ordner kommt: Der
 * Client nennt seine Umgebung in `X-Minimap-Folder`. Fehlt die Kopfzeile, ist der Grund `folder-missing`; steht darin
 * eine nicht erweiterte Variable (`${PWD}`), `folder-unexpanded`; liegt der Ordner weder in einer offenen Umgebung
 * noch in einem Worktree ihres Repositorys (`openFolderOf`), `folder-not-open`. Erst danach fragt der Server den Kern
 * nach der einen Erweiterung der offenen Umgebung (`target`) und prüft ihren Ordner mit denselben Gurten wie über stdio (`extensionFolder`, `writeTarget`).
 * Ohne Umgebung, ohne Erweiterung und mit unpassendem Ordner wird nichts geschrieben.
 *
 * Eine Antwort trägt den Wert oder `{ reason, detail? }` strukturiert und denselben Text wie über stdio
 * (`refused: <grund>`), damit die Überwachung den Grund liest (`MCP_CALL_REASONS`).
 */
import type { ExtensionToolAnswer } from '../../../shared/extension-tools/tools'
import { isRecord } from '../../../shared/util/as-object'
import type { ExtensionToolsHttpParts, McpToolServer } from '../../ports/mcp-endpoint'
import { folderHeaderRefusal, openFolderOf } from '../mcp-http/open-folder'
import { extensionFolder } from './folder'
import type { RunBuild } from './offline'
import { callExtensionTool, EXTENSION_TOOLS_SERVER_NAME, extensionToolList, type AskApp } from './toolset'

interface ExtensionToolsHttpOptions extends ExtensionToolsHttpParts {
  /** Nur im Test ersetzt. */
  run?: RunBuild
}

/** Die Kopfzeile fehlt, ist nicht erweitert, oder sie nennt keine offene Umgebung (Spec „Gründe“, Werkzeug). */
type FolderRefusal = { reason: 'folder-missing' | 'folder-unexpanded' | 'folder-not-open' }

const refusalText = (reason: string, detail: unknown): string =>
  detail === undefined ? `refused: ${reason}` : `refused: ${reason}\n${JSON.stringify(detail)}`

function replyOf(answer: ExtensionToolAnswer | FolderRefusal) {
  if ('reason' in answer) {
    const detail = 'detail' in answer ? answer.detail : undefined
    const structured = detail === undefined ? { reason: answer.reason } : { reason: answer.reason, detail }
    return { isError: true, structured, text: refusalText(answer.reason, detail) }
  }
  const result = answer.result ?? { accepted: true }
  return { isError: false, structured: isRecord(result) ? result : { result }, text: JSON.stringify(result) }
}

export function extensionToolsHttpServer(options: ExtensionToolsHttpOptions): McpToolServer {
  async function answer(tool: string, input: unknown, folder: string | undefined) {
    const refused = folderHeaderRefusal(folder)
    if (refused || folder === undefined) return { reason: refused ?? 'folder-missing' } as const
    const opened = await openFolderOf(folder, options.environments(), options.platform)
    if (opened === undefined) return { reason: 'folder-not-open' } as const
    const target = options.target(opened.environment)
    const place = async () => ('reason' in target ? target : extensionFolder(target.folder))
    const ask: AskApp = async (op, since) => ('reason' in target ? target : target.ask(op, since))
    return callExtensionTool(tool, input, { place, template: options.template, ask, run: options.run })
  }
  return {
    name: EXTENSION_TOOLS_SERVER_NAME,
    version: '1.0.0',
    tools: () =>
      extensionToolList.map(({ name, description, inputSchema }) => ({
        name,
        description,
        inputSchema: { ...inputSchema }
      })),
    call: async ({ tool, arguments: input, folder }) => replyOf(await answer(tool, input, folder))
  }
}
