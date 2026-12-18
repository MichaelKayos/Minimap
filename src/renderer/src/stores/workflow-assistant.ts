import { defineStore } from 'pinia'
import { api } from '../app/api'
import type { AssistantRequest, AssistantResult } from '../../../shared/contract/workflow-assistant'

export const useWorkflowAssistantStore = defineStore('workflow-assistant', () => {
  async function ask(input: AssistantRequest): Promise<AssistantResult> {
    const doc = input.definition
    const definition = {
      id: doc.id,
      name: doc.name,
      nodes: doc.nodes.map(({ id, name, kind, parentId, laneId, x, y, width, height }) => ({
        id,
        name,
        kind,
        parentId,
        laneId,
        x,
        y,
        width,
        height
      })),
      lanes: doc.lanes.map(({ id, name, parentId, x, y, width, height }) => ({
        id,
        name,
        parentId,
        x,
        y,
        width,
        height
      })),
      flows: doc.flows.map(({ id, sourceId, targetId }) => ({ id, sourceId, targetId }))
    }
    try {
      return await api.workflowAssistant.ask({ ...input, definition })
    } catch {
      return { reason: 'failed' }
    }
  }
  return { ask }
})
