<script setup lang="ts">
import { computed } from 'vue'
import type { WorkflowDefinition, WorkflowNode } from '../../../../../shared/workflows/model'
import { setting } from '../../../workflows/forms'
import { useMessages } from '../../../composables/use-i18n'
const props = defineProps<{ doc: WorkflowDefinition; node: WorkflowNode | undefined }>()
const emit = defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.canvas.fields)
const config = computed(() => (props.node ? props.node.settings : props.doc.settings))
function placeholder(key: string) {
  return (props.node && setting(props.doc.settings, key)) || labels.value.default
}
function updateNumber(key: string, input: HTMLInputElement) {
  if (input.validity.valid) emit('patch', { [key]: input.value ? input.valueAsNumber : undefined })
}
const routes = computed(() =>
  props.doc.flows
    .filter((e) => e.sourceId === props.node?.id)
    .map((e) => {
      const to = props.doc.nodes.find((n) => n.id === e.targetId)
      return { id: e.id, title: e.name || to?.name || (to ? t.value.workflows.canvas.kinds[to.kind] : e.targetId) }
    })
)
</script>
<template>
  <details>
    <summary>{{ labels.advanced }}</summary>
    <div class="stack">
      <label v-for="key in ['timeout', 'retries'] as const" :key="key" class="field">
        <span class="caption">{{ labels[key] }}</span>
        <input
          type="number"
          :name="key"
          :min="key === 'timeout' ? 1 : 0"
          step="1"
          :placeholder="placeholder(key)"
          :value="setting(config, key)"
          @change="updateNumber(key, $event.target as HTMLInputElement)"
        />
      </label>
      <template v-if="node">
        <label v-for="key in ['onError', 'onTimeout'] as const" :key="key" class="field">
          <span class="caption">{{ labels[key] }}</span>
          <select
            :name="key"
            :value="setting(config, key)"
            @change="emit('patch', { [key]: ($event.target as HTMLSelectElement).value || undefined })"
          >
            <option value="">{{ labels.pause }}</option>
            <option v-for="route in routes" :key="route.id" :value="route.id">{{ route.title }}</option>
          </select>
        </label>
      </template>
    </div>
  </details>
</template>
<style scoped>
.stack {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  margin-block: 8px;
}
</style>
