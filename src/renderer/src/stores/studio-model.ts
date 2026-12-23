import { createActivityLedger } from '../../../shared/registration'
import { defineStore } from 'pinia'
import { usePluginSlotsStore } from './plugin-slots'
import { api } from '../app/api'
import type { WorkflowDocument } from '../../../shared/contract/workflows'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { ProductCommand } from '../../../shared/studio/product-model'

// Die Studio-Vorschau behält ihren eigenen Entwurf. Die Arbeitskopie im
// Workflow-Bereich darf beim Speichern einer Variante nicht wechseln.
export const useStudioModelStore = defineStore('studio-model', () => {
  const activity = createActivityLedger()
  function create(next: string, definition: WorkflowDefinition, source?: WorkflowDocument) {
    const id = 'workflow-' + crypto.randomUUID()
    if (!source) return api.workflows.create({ file: next, definition: { ...definition, id, name: next.slice(0, -5) } })
    const input = { file: source.file, revision: source.revision, next, id }
    return source.definition.version ? api.workflows.restore(input) : api.workflows.copy(input)
  }
  return {
    activity,
    proposals: (environment: string, idea: string, revision: number, types: string[]) =>
      usePluginSlotsStore().studioProposals?.({ environment, idea, revision, types }) ??
      Promise.resolve({ reason: 'unavailable' as const }),
    create,
    save: ({ file, revision }: WorkflowDocument, definition: WorkflowDefinition) =>
      api.workflows.save({ file, revision, definition }),
    publish: ({ file, revision }: WorkflowDocument, version: string) =>
      api.workflows.publish({ file, revision, version }),
    evidence: (environment: string) => api.studio.evidence({ environment }),
    inventory: (environment: string) => api.studio.inventory({ environment }),
    model: (environment: string, command: ProductCommand) =>
      api.studio.model({ environment, command: JSON.stringify(command) })
  }
})
