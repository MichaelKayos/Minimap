/**
 * Der Anbieter einer Vorlage (workflows/77): Ein Autopilot startet ohne Klick, darum nimmt eine Vorlage den ersten
 * Anbieter, der das kann, und nennt ihn schon im Dialog. Ein gewählter Anbieter bleibt.
 */
import type { StartableAgent } from '../../contract/workflow-runs'
import type { WorkflowDefinition } from '../model'
import { promptAgent } from '../prompt-agent'

/** Die Vorlage mit ihrem Anbieter; `undefined`, wenn gerade keiner ohne Menschen startet. */
export function withAgent(
  definition: WorkflowDefinition,
  agents: readonly StartableAgent[]
): WorkflowDefinition | undefined {
  const open = definition.nodes.some((node) => node.kind === 'prompt' && !promptAgent(definition, node)?.provider)
  if (!open) return definition
  const found = agents.find(({ unattended }) => unattended)
  if (!found) return undefined
  const provider = { instanceId: found.instanceId, kind: found.kind }
  return { ...definition, settings: { ...definition.settings, provider } }
}
