<script setup lang="ts">
import { computed } from 'vue'
import { useViewStore } from '../../../stores/view'
import { useMessages } from '../../../composables/use-i18n'
import type { WorkflowCheckpoint, WorkflowRun } from '../../../../../shared/workflows/journal'
const props = defineProps<{
  run: WorkflowRun | undefined
  point: WorkflowCheckpoint | undefined
  snapshot: number | undefined
  embedded: boolean
  runId: string
}>()
defineEmits<{ close: []; live: []; open: [] }>()
const view = useViewStore()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor)
const state = computed(() => props.point?.state.status)
const word = computed(() => {
  const status = state.value
  if (!status) return ''
  const text = t.value.workflows.canvas.simulation.states[status]
  if (props.snapshot) return l.value.snapshot + ' ' + props.snapshot + ' · ' + text
  return status === 'running' ? l.value.live + ' · ' + text : text
})
</script>
<template>
  <div class="bar">
    <!-- Auf der Seite Workflows geht es über die Kopfzeile der Seitenleiste zurück (app-rahmen/66); im Feld bleibt „Schließen“. -->
    <button v-if="embedded" class="button quiet" type="button" @click="$emit('close')">{{ l.close }}</button>
    <template v-if="run && point">
      <strong>{{ run.definition.name }} · {{ l.source }} {{ run.definition.version }}</strong>
      <span class="status" role="status" :data-state="state">{{ word }}</span>
      <button v-if="snapshot" type="button" class="button" @click="$emit('live')">{{ l.live }}</button>
      <button v-if="!embedded" class="button" type="button" @click="$emit('open')">{{ l.workspace }}</button>
      <button v-else class="button" type="button" @click="view.navigate({ type: 'workflows', run: runId })">
        {{ l.title }}
      </button>
    </template>
  </div>
</template>
<style scoped>
.status {
  color: var(--text);
  font-weight: 600;
  margin-right: auto;
}
.status[data-state='running'] {
  color: var(--accent);
}
.status:is([data-state='waiting'], [data-state='blocked'], [data-state='failed'], [data-state='rejected']) {
  color: var(--amber);
}
</style>
