<script setup lang="ts">
import { computed } from 'vue'
import { asObject } from '../../../../../shared/util/as-object'
import { useWorkflowServiceFields, type ServiceFieldProps } from '../../../composables/use-workflow-service-fields'
import { setting } from '../../../workflows/forms'

const props = defineProps<ServiceFieldProps>()
const emit = defineEmits<{ change: [action: Record<string, unknown>] }>()
const { t, labels, raw } = useWorkflowServiceFields(props)
const decision = computed(() => asObject(raw.value['decision']))
const gates = computed(() => props.doc.nodes.filter((node) => node.kind === 'human'))

function choose(nodeId: string) {
  const { decision: previous, ...rest } = raw.value
  emit('change', nodeId ? { ...rest, decision: { heading: '## Gates', ...asObject(previous), nodeId } } : rest)
}
function rename(heading: string) {
  emit('change', { ...raw.value, decision: { ...decision.value, heading } })
}
</script>
<template>
  <label v-if="gates.length" class="field"
    ><span class="caption">{{ labels.decision }}</span>
    <select
      name="service-decision"
      :value="setting(decision, 'nodeId')"
      @change="choose(($event.target as HTMLSelectElement).value)"
    >
      <option value="">{{ t.workflows.canvas.none }}</option>
      <option v-for="gate in gates" :key="gate.id" :value="gate.id">{{ gate.name || gate.id }}</option>
    </select>
  </label>
  <label v-if="raw['decision']" class="field"
    ><span class="caption">{{ labels.heading }}</span>
    <input
      name="service-heading"
      :value="setting(decision, 'heading')"
      @change="rename(($event.target as HTMLInputElement).value.trim())"
    />
  </label>
</template>
