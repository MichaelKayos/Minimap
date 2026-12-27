<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'

const props = defineProps<{ raw: Record<string, unknown> }>()
const emit = defineEmits<{ patch: [settings: Record<string, unknown>] }>()
const store = useWorkflowRunsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor.triggers)
const owned = computed(() => props.raw['owner'] !== undefined)
function assign(value: string) {
  emit('patch', { owner: value === 'personal' ? undefined : '' })
  if (value === 'assigned') void store.loadTriggers()
}
</script>
<template>
  <label class="field"
    ><span class="caption">{{ l.owner }}</span>
    <select :value="owned ? 'assigned' : 'personal'" @change="assign(($event.target as HTMLSelectElement).value)">
      <option value="personal">{{ l.personal }}</option>
      <option value="assigned">{{ l.assigned }}</option>
    </select></label
  >
  <template v-if="owned">
    <label class="field"
      ><span>{{ l.localHint }}</span>
      <input :value="raw['owner']" @change="emit('patch', { owner: ($event.target as HTMLInputElement).value.trim() })"
    /></label>
    <button
      type="button"
      class="button"
      :disabled="!store.automation"
      @click="emit('patch', { owner: store.automation?.actor })"
    >
      {{ l.myId }}
    </button>
    <p class="hint">{{ store.automation?.actor }}</p>
  </template>
</template>
