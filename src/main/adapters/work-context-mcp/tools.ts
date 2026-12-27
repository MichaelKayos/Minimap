/**
 * Die Werkzeuge des MCP-Servers „minimap-work-contexts“ (M15, Ticket 69): Namen und Eingaben aus
 * den gemeinsamen Werkzeugen (`agentCallSchema`, Ticket 66), als JSON Schema ohne `op`. Die
 * Operation folgt aus dem Namen; gelesen und geprüft wird jede Eingabe erst im Hauptprozess.
 */
import { toJsonSchema } from '@valibot/to-json-schema'
import { asObject } from '../../../shared/util/as-object'
import { agentCallSchema } from '../../../shared/work-contexts/agent-tools'
import { MCP_TOOL_OPERATIONS, type McpToolName } from '../../../shared/work-contexts/mcp-access'

const DESCRIPTIONS: Record<McpToolName, string> = {
  list_work_contexts: 'Lists the Minimap work contexts this session may see.',
  read_work_context: 'Reads a work context, optionally only some sections.',
  load_work_context: 'Loads selected sections, optionally of an earlier revision.',
  suggest_work_context_change: 'Suggests changes against the revision you read; your rights decide whether they apply.',
  report_work_context_progress: 'Reports progress: finished tasks, new tasks, tests, files and blockers.',
  work_context_history: 'Lists the revisions of a work context.'
}

interface ToolDescriptor {
  name: McpToolName
  description: string
  inputSchema: { type: 'object'; [key: string]: unknown }
}

/** Das Schema einer Operation ohne das Feld `op`; Prüfungen ohne JSON-Form bleiben beim Hauptprozess. */
function inputSchemaOf(op: string): ToolDescriptor['inputSchema'] {
  const option = agentCallSchema.options.find((candidate) => candidate.entries.op.literal === op)
  const schema = asObject(option && toJsonSchema(option, { errorMode: 'ignore' }))
  const { op: _op, ...properties } = asObject(schema['properties'])
  const listed = schema['required']
  const required = (Array.isArray(listed) ? listed : []).filter(
    (key): key is string => typeof key === 'string' && key !== 'op'
  )
  return { type: 'object', properties, required, additionalProperties: false }
}

export const workContextTools: ToolDescriptor[] = Object.entries(MCP_TOOL_OPERATIONS).map(([name, op]) => ({
  name: name as McpToolName,
  description: DESCRIPTIONS[name as McpToolName],
  inputSchema: inputSchemaOf(op)
}))
