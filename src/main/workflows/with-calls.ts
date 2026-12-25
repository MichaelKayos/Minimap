/** Ein Workflow mit allen, die er aufruft, über jede Ebene: Wer ihn einschaltet, schaltet auch ihre Agenten ein. */
import type { WorkflowDefinition } from '../../shared/workflows/model'
import { workflowCall } from '../../shared/workflows/service'
import type { createWorkflowLibrary } from './library'

type Library = Pick<ReturnType<typeof createWorkflowLibrary>, 'version'>

/** Ob einer der Workflows einen Agenten arbeiten lässt. */
export const startsAgents = (all: readonly WorkflowDefinition[]) =>
  all.some(({ nodes }) => nodes.some(({ kind }) => kind === 'prompt' || kind === 'agent'))

/**
 * Ob alles darin ohne Menschen startet (workflows/74). Ohne Agenten immer; sonst nur, wenn `unattended` es ausdrücklich
 * bestätigt: Fehlt die Auskunft, ist es nicht erlaubt.
 */
export const startsAlone = (
  all: readonly WorkflowDefinition[],
  unattended: ((definitions: readonly WorkflowDefinition[]) => boolean) | undefined
) => !startsAgents(all) || unattended?.(all) === true

/** Die Definition und jede aufgerufene einmal, auch bei einem Kreis; `undefined`, wenn eine fehlt oder nicht lesbar ist. */
export async function withCalls(own: WorkflowDefinition, library: Library): Promise<WorkflowDefinition[] | undefined> {
  const found = new Map([['', own]])
  for (const definition of found.values()) {
    for (const node of definition.nodes) {
      const call = workflowCall(node)
      if (!call || found.has(call.id + '@' + call.version)) continue
      const doc = await library.version(call)
      if ('reason' in doc) return undefined
      found.set(call.id + '@' + call.version, doc.definition)
    }
  }
  return [...found.values()]
}
