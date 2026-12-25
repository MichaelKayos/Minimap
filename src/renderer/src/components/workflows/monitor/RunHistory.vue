<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import { useMessages } from '../../../composables/use-i18n'
import { useLaneUntil } from '../../../composables/use-lane-until'
import { haltOf } from '../../../../../shared/workflows/halt'
import { useViewStore } from '../../../stores/view'
import { activationLine } from '../../../workflows/autopilots/lines'
import { runWord } from '../../../workflows/run-report'
const store = useWorkflowRunsStore()
const view = useViewStore()
const until = useLaneUntil()
const t = useMessages()
onMounted(() => void store.loadTriggers())
const alerts = computed(() => store.automation?.entries.filter((row) => row.status !== 'active') ?? [])
const rows = computed(() =>
  store.items.flatMap(({ run }) => {
    const last = run.checkpoints.at(-1)
    return last ? [{ run, last }] : []
  })
)
</script>
<template>
  <button
    v-for="row in alerts"
    :key="row.file"
    class="button row"
    type="button"
    @click="view.navigate({ type: 'workflows', definition: row.file })"
  >
    {{ row.id }} · {{ row.version }} · {{ activationLine(row, t.workflows.monitor.triggers) }} {{ row.missed || '' }}
  </button>
  <details v-if="rows.length" class="history">
    <summary>{{ t.workflows.monitor.history }} · {{ rows.length }}</summary>
    <button
      v-for="{ run, last } in rows"
      :key="run.runId"
      type="button"
      class="button quiet row"
      @click="view.navigate({ type: 'workflows', run: run.runId })"
    >
      <span class="truncate">{{ run.definition.name }} · {{ run.definition.version }}</span>
      <span>{{ runWord(run, last, t.workflows) }}<template v-if="until && haltOf(run)"> · {{ until }}</template></span>
      <time :datetime="new Date(last.at).toISOString()">{{ new Date(last.at).toLocaleString() }}</time>
    </button>
  </details>
</template>
<style scoped>
.history {
  padding: 10px 16px;
  border-bottom: 1px solid var(--line);
  max-height: 35%;
  overflow: auto;
}
summary {
  font-weight: 600;
  cursor: pointer;
}
.row {
  width: 100%;
  display: flex;
  gap: 12px;
  justify-content: flex-start;
}
time {
  margin-left: auto;
  color: var(--muted);
}
</style>
