<script setup lang="ts">
import { computed } from 'vue'
import type { WorkflowFlow, WorkflowDefinition, WorkflowNode } from '../../../../shared/workflows/model'
import { changeFlow } from '../../workflows/diagram'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ doc: WorkflowDefinition; edge: WorkflowFlow; editable: boolean }>()
const emit = defineEmits<{ change: [doc: WorkflowDefinition] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas)
const endpoints = computed(() => {
  const source = props.doc.nodes.find((n) => n.id === props.edge.sourceId)
  return props.doc.nodes.filter((n) => n.parentId === source?.parentId)
})

function disabled(key: 'sourceId' | 'targetId', option: WorkflowNode) {
  return key === 'sourceId'
    ? option.id === props.edge.targetId || option.kind === 'end'
    : option.id === props.edge.sourceId || option.kind === 'start'
}
function flow(key: 'sourceId' | 'targetId' | 'condition', value: string) {
  emit('change', changeFlow(props.doc, props.edge.id, { [key]: value }))
}
</script>
<template>
  <label v-for="key in ['sourceId', 'targetId'] as const" :key="key" class="field">
    <span class="caption">{{ key === 'sourceId' ? labels.from : labels.to }}</span>
    <select :value="edge[key]" :disabled="!editable" @change="flow(key, ($event.target as HTMLSelectElement).value)">
      <option v-for="option in endpoints" :key="option.id" :value="option.id" :disabled="disabled(key, option)">
        {{ option.name || labels.kinds[option.kind] }} · {{ option.id.slice(-5) }}
      </option>
    </select>
  </label>
  <label class="field"
    ><span class="caption">{{ labels.condition }}</span>
    <input
      :value="edge.condition"
      :disabled="!editable"
      @change="flow('condition', ($event.target as HTMLInputElement).value)"
    />
  </label>
</template>
