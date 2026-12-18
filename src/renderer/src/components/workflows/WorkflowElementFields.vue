<script setup lang="ts">
import { computed } from 'vue'
import type { WorkflowDefinition } from '../../../../shared/workflows/model'
import WorkflowFlowFields from './WorkflowFlowFields.vue'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ doc: WorkflowDefinition; selectedId: string | undefined; editable: boolean }>()
const emit = defineEmits<{ change: [doc: WorkflowDefinition]; open: [id: string] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas)
const node = computed(() => props.doc.nodes.find((n) => n.id === props.selectedId))
const lane = computed(() => props.doc.lanes.find((l) => l.id === props.selectedId))
const edge = computed(() => props.doc.flows.find((e) => e.id === props.selectedId))
const item = computed(() => node.value ?? lane.value ?? edge.value)
const lanes = computed(() => props.doc.lanes.filter((l) => l.parentId === node.value?.parentId))
const assigned = computed(() => (node.value?.kind === 'agent' ? node.value.agentId : undefined))
function change(patch: { name?: string; laneId?: string | undefined; suggestedAgentId?: string | undefined }) {
  const doc = props.doc
  const update = <T extends { id: string }>(entry: T) =>
    entry.id === props.selectedId ? { ...entry, ...patch } : entry
  emit('change', { ...doc, nodes: doc.nodes.map(update), lanes: doc.lanes.map(update), flows: doc.flows.map(update) })
}
</script>
<template>
  <label v-if="item" class="field"
    ><span class="caption">{{ t.workflows.name }}</span>
    <input
      :value="item.name"
      :disabled="!editable"
      @change="change({ name: ($event.target as HTMLInputElement).value })"
    />
  </label>
  <WorkflowFlowFields v-if="edge" :doc="doc" :edge="edge" :editable="editable" @change="emit('change', $event)" />

  <button v-if="node?.kind === 'subprocess'" type="button" class="button" @click="emit('open', node.id)">
    {{ labels.open }}
  </button>
  <label v-if="node && lanes.length" class="field"
    ><span class="caption">{{ labels.lane }}</span>
    <select
      :disabled="!editable"
      :value="node.laneId ?? ''"
      @change="change({ laneId: ($event.target as HTMLSelectElement).value || undefined })"
    >
      <option value="">{{ labels.none }}</option>
      <option v-for="l in lanes" :key="l.id" :value="l.id">{{ l.name || labels.lane }} · {{ l.id.slice(-5) }}</option>
    </select>
  </label>
  <p v-if="assigned" class="hint">{{ labels.assigned }} · {{ assigned }}</p>
  <label v-if="lane" class="field"
    ><span class="caption">{{ labels.suggestion }}</span>
    <input
      :value="lane.suggestedAgentId"
      :disabled="!editable"
      @change="change({ suggestedAgentId: ($event.target as HTMLInputElement).value.trim() || undefined })"
    />
  </label>
</template>
