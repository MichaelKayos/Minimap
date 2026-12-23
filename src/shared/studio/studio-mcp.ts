/**
 * Der Server „studio“ als MCP über stdio (design-studio/24) mit `report_result`, den Werkzeugen des Prüftabs
 * (design-studio/20) und denen des Dev-Browsers (agent-driven-interactions/61); das Protokoll steht in
 * `../mcp/stdio-server.ts`. Aufrufe mit Projektrechten gehen an das Gateway. Die öffentlichen ECS-Operationen
 * lesen nur mitgelieferte Definitionen und explizite Eingaben und schreiben nichts.
 */
import { toJsonSchema } from '@valibot/to-json-schema'
import { callEcs, ecsOperations } from './ecs-operations'
import { answerMcpLine } from '../mcp/stdio-server'
import { checkToolList } from './check-tab'
import { devToolList } from './dev-browser'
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

const publicTools = ecsOperations.map(({ tool, description, input }) => ({
  name: tool,
  description,
  inputSchema: toJsonSchema(input)
}))
const tools = [reportResultTool, ...checkToolList, ...devToolList, ...publicTools]

/** Die Antwort auf eine Zeile; `undefined` für eine Benachrichtigung oder eine Antwort des Clients. */
export function answerMcp(text: string, call: StudioCall): Promise<object | undefined> {
  return answerMcpLine(text, {
    name: 'minimap-studio',
    tools,
    call: async (name, input) => {
      const operation = ecsOperations.find((entry) => entry.tool === name)
      return operation ? callEcs(operation.id, input) : call(name, input)
    }
  })
}
