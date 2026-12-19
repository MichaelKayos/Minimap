/**
 * Der Server „studio“ als MCP über stdio (design-studio/24) mit `report_result` und den Werkzeugen des Prüftabs
 * (design-studio/20); das Protokoll steht in `../mcp/stdio-server.ts`. Jeder Aufruf geht an das Gateway (`call`); der
 * Server selbst entscheidet nichts und schreibt nichts.
 */
import { answerMcpLine } from '../mcp/stdio-server'
import { checkToolList } from './check-tab'
import type { StudioRefusal } from './studio-refusal'
import { REPORT_RESULT, reportResultInputSchema } from './studio-tool'

/** Was das Gateway auf einen Aufruf antwortet. */
export type StudioCall = (
  tool: string,
  input: unknown
) => Promise<{ ok: true; result?: unknown } | { reason: StudioRefusal }>

/** `report_result` für `tools/list`; dieselbe Beschreibung in der Schleife von Ollama (ollama-integration/10). */
export const reportResultTool = {
  name: REPORT_RESULT,
  description:
    'Reports your result for one note of a Minimap Studio request. Call it once per note instead of editing the request file.',
  inputSchema: reportResultInputSchema
}

const tools = [reportResultTool, ...checkToolList]

/** Die Antwort auf eine Zeile; `undefined` für eine Benachrichtigung oder eine Antwort des Clients. */
export function answerMcp(text: string, call: StudioCall): Promise<object | undefined> {
  return answerMcpLine(text, { name: 'minimap-studio', tools, call })
}
