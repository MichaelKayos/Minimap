<script setup lang="ts">
import WorkflowScope from './WorkflowScope.vue'
import WorkflowSignals from './WorkflowSignals.vue'
import { computed } from 'vue'
import type { WorkflowDefinition } from '../../../../../shared/workflows/model'
import { workflowObjects } from '../../../../../shared/studio/ecs-workflow'
import { useMessages } from '../../../composables/use-i18n'
import { useModelWorkflowMessages } from '../../../composables/use-model-workflow-messages'

const props = defineProps<{
  definition: WorkflowDefinition
  environment?: string | undefined
  revision: string
  selected?: string | undefined
}>()
const emit = defineEmits<{ locate: [id: string] }>()
const t = useModelWorkflowMessages()
const messages = useMessages()
const canvas = computed(() => messages.value.workflows.canvas)
const items = computed(() => workflowObjects(props.definition, props.revision))
function label(item: ReturnType<typeof workflowObjects>[number]) {
  const kind = item.kind === 'flow' ? canvas.value.sequence : canvas.value.kinds[item.kind]
  return [kind, item.name || item.id, item.id].join(' · ')
}
const selected = computed(() => items.value.find((item) => item.id === props.selected))
</script>
<template>
  <div class="elements">
    <strong>{{ t.components }} · {{ items.length }}</strong>
    <p v-if="!items.length">{{ t.empty }}</p>
    <select
      v-else
      :aria-label="t.components"
      :value="selected?.id ?? ''"
      @change="emit('locate', ($event.target as HTMLSelectElement).value)"
    >
      <option value="" disabled>{{ t.locate }}</option>
      <option v-for="item in items" :key="item.key" :value="item.id">
        {{ label(item) }}
      </option>
    </select>
    <small v-if="selected"
      >{{ definition.id }} / {{ definition.version ?? t.draft }} · {{ revision.slice(0, 8) }} /
      {{ [...selected.path, selected.id].join(' / ') }}</small
    >
  </div>
  <WorkflowSignals
    :definition="definition"
    :environment="environment"
    :items="items"
    @locate="emit('locate', $event)"
  />
  <WorkflowScope />
</template>
<style scoped>
.elements {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
select {
  max-width: 100%;
  padding: 6px;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}
small {
  display: block;
  color: var(--muted);
  overflow-wrap: anywhere;
}
</style>
