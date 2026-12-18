import { workflowCall } from '../../shared/workflows/service'
import type { WorkflowDocument } from '../../shared/contract/workflows'
import type { WorkflowDefinition } from '../../shared/workflows/model'
import { validateWorkflow } from '../../shared/workflows/validation'

export const frozenName = (file: string) => file.toLowerCase().endsWith('.published.bpmn')
export const archived = (doc: WorkflowDefinition) => doc.settings?.['archived'] === true
export const publicationFile = (digest: string) => digest + '.published.bpmn'

/** Eine mehrdeutige Kombination aus Kennung und Fassung darf keinen Aufruf entscheiden. */
export function uniqueVersion(docs: WorkflowDocument[], id: string, version: string) {
  const matches = docs.filter((d) => d.definition.id === id && d.definition.version === version)
  return matches.length === 1 ? matches[0] : undefined
}

/**
 * Eine Fassung bindet jeden Aufruf an die genaue XML-Datei des Teilprozesses.
 * Deren Name enthält den bereits geprüften SHA-256. Bei späterer Auflösung
 * niemals still zur nächsten Datei mit derselben Versionsbezeichnung wechseln.
 */
export function boundDefinition(
  input: WorkflowDefinition,
  docs: WorkflowDocument[],
  publish = false
): WorkflowDefinition | undefined {
  const nodes = structuredClone(input.nodes)
  const pending = new Set([nodes])
  for (const scope of pending) {
    for (const node of scope) {
      const call = workflowCall(node)
      if (!call) continue
      const found = resolveCall(node, call, docs, publish && scope === nodes)
      if (!found) return undefined
      pending.add(found.definition.nodes)
    }
  }
  return { ...input, nodes }
}

function resolveCall(
  node: WorkflowDefinition['nodes'][number],
  call: { id: string; version: string },
  docs: WorkflowDocument[],
  bind: boolean
) {
  if (!call.id || !call.version) return undefined
  const found = uniqueVersion(docs, call.id, call.version)
  if (!found || archived(found.definition) || !validateWorkflow(found.definition).canStart) return undefined
  const pin = node.settings?.['calledFile']
  if (bind && pin === undefined) node.settings = { ...node.settings, calledFile: found.file }
  else if (pin !== found.file) return undefined
  return found
}
