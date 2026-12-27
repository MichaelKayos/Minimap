/**
 * Das Werkzeugregister der eigenen Schleife (ollama-integration/05, G8, G13): Werkzeuge aus einer geschlossenen
 * Menge von Quellen, je Werkzeug Name, Beschreibung, Eingabe-Schema (als JSON Schema für das Modell), Quelle und ob
 * ein Aufruf eine Freigabe braucht. Ein Aufruf prüft Namen und Eingabe und ergibt einen Schritt: ein Ergebnis
 * oder eine Freigabe mit Vorschau, die erst `apply` ausführt.
 */
import * as v from 'valibot'
import { toJsonSchema } from '@valibot/to-json-schema'
import type { ToolApproval, ToolReason, ToolSource } from '../../shared/local-agent/tools'
import type { ToolContext, ToolRegistry, ToolResult, ToolStep } from '../ports/local-tools'

export type { ToolContext, ToolResult, ToolStep } from '../ports/local-tools'

/** Quelle und Freigabe zusammen: Ein fremdes MCP-Werkzeug fragt immer (G13), `readOnlyHint` zählt nicht. */
type Origin =
  | { source: Exclude<ToolSource, 'foreign-mcp'>; approval: ToolApproval }
  | { source: 'foreign-mcp'; approval: 'required' }

/** Ein Werkzeug, wie man es anmeldet: mit seiner Eingabe als Typ. */
type ToolDefinition<I> = Origin & {
  name: string
  description: string
  input: v.GenericSchema<unknown, I>
  /** Ein JSON Schema von Hand, wo es schon eines gibt (Studio, Mail); sonst aus `input`. */
  schema?: object
  run(input: I, context: ToolContext): Promise<ToolStep>
}

/** Ein angemeldetes Werkzeug, wie das Register es kennt: ohne den Typ der Eingabe. */
export type LocalTool = Origin & {
  name: string
  description: string
  /** Es ändert Dateien; ohne Angabe liest es nur. */
  writes?: true | undefined
  /** Das Eingabe-Schema als JSON Schema, für die Werkzeugliste an das Modell. */
  inputSchema: object
  call(input: unknown, context: ToolContext): Promise<ToolStep>
}

/** Ein fertiger Schritt mit Ergebnis, und einer mit Grund. */
export const resultStep = (result: ToolResult): ToolStep => ({ kind: 'result', result })
export const refusedStep = (reason: ToolReason): ToolStep => resultStep({ reason })
/** Ein Schritt, der auf die Freigabe wartet; ohne Diff (MCP-Werkzeuge), `apply` erst danach. */
export const approvalStep = (apply: () => Promise<ToolResult>): ToolStep => ({
  kind: 'approval',
  preview: undefined,
  apply
})
/** Ein Schritt nach der Freigabe des Werkzeugs: ohne gleich das Ergebnis, mit erst nach der Freigabe. */
export const stepFor = async (approval: ToolApproval, call: () => Promise<ToolResult>): Promise<ToolStep> =>
  approval === 'none' ? resultStep(await call()) : approvalStep(call)

/** Macht aus einer Definition ein Werkzeug des Registers; die Eingabe wird vor `run` geprüft. */
export function defineTool<I>(definition: ToolDefinition<I>): LocalTool {
  const { input, run, schema, ...rest } = definition
  return {
    ...rest,
    inputSchema: schema ?? toJsonSchema(input, { errorMode: 'ignore' }),
    call: async (value, context) => {
      const parsed = v.safeParse(input, value)
      return parsed.success ? run(parsed.output, context) : refusedStep('invalid-input')
    }
  }
}

/**
 * Das Register über `tools`. Gibt es einen Namen zweimal, gilt das erste: Die eigenen Werkzeuge stehen vorn und
 * werden von keinem MCP-Werkzeug verdeckt. Wirft ein Werkzeug (oder sein `apply`) doch, wird daraus `failed`.
 */
export function createToolRegistry(tools: readonly LocalTool[]): ToolRegistry {
  const byName = new Map<string, LocalTool>()
  for (const tool of tools) if (!byName.has(tool.name)) byName.set(tool.name, tool)
  return {
    list: () =>
      [...byName.values()].map(({ name, description, inputSchema, source, approval, writes }) => ({
        name,
        description,
        inputSchema,
        source,
        approval,
        ...(writes && { writes })
      })),
    async call(name, input, context) {
      const tool = byName.get(name)
      if (!tool) return refusedStep('unknown-tool')
      const step = await tool.call(input, context).catch(() => refusedStep('failed'))
      if (step.kind === 'result') return step
      return { ...step, apply: () => step.apply().catch((): ToolResult => ({ reason: 'failed' })) }
    }
  }
}
