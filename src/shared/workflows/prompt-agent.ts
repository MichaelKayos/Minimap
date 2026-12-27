/**
 * Womit ein Auftrag startet (workflows/82): Anbieter, Modell und Aufwand aus dem Schritt, sonst aus dem Workflow. Die
 * Angaben sind Text; ob es sie gibt, sagt allein der gewählte Anbieter. Hier steht darum keine Liste von Anbietern
 * oder Modellen.
 */
import * as v from 'valibot'
import { identifier } from '../sessions/native-values'
import { providerTarget } from '../sessions/provider-target'
import type { WorkflowDefinition, WorkflowNode } from './model'

const agentSettings = v.object({
  provider: v.optional(providerTarget),
  model: v.optional(identifier),
  effort: v.optional(identifier)
})
export type PromptAgent = v.InferOutput<typeof agentSettings>

/** Ohne gültige Angaben `undefined`. Modell und Aufwand gelten nur zusammen mit dem Anbieter, für den sie gewählt sind. */
export function promptAgent(
  definition: Pick<WorkflowDefinition, 'settings'>,
  node: Pick<WorkflowNode, 'settings'>
): PromptAgent | undefined {
  const base = v.safeParse(agentSettings, definition.settings ?? {})
  const local = v.safeParse(agentSettings, node.settings ?? {})
  if (!base.success || !local.success) return undefined
  return local.output.provider ? local.output : { ...base.output, ...local.output }
}
