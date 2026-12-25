<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { formatDuration } from '../../../costs/format'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import { metricsExport, runMetrics } from '../../../workflows/run-metrics'

const store = useWorkflowRunsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor.metrics)
const metrics = computed(() => runMetrics(store.items))
const url = ref('')
watch(
  metrics,
  (value, _, cleanup) => {
    const next = URL.createObjectURL(new Blob([metricsExport(value)], { type: 'application/json' }))
    url.value = next
    cleanup(() => URL.revokeObjectURL(next))
  },
  { immediate: true }
)
const percent = (share: number) => Math.round(share * 100) + ' %'
</script>
<template>
  <details v-if="metrics.length" class="metrics">
    <summary>{{ l.title }}</summary>
    <table v-for="workflow in metrics" :key="workflow.id" :data-metrics="workflow.id">
      <caption>
        {{ workflow.name }}
        ·
        {{ l.runs(workflow.runs) }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ l.step }}</th>
          <th scope="col">{{ l.work }}</th>
          <th scope="col">{{ l.wait }}</th>
          <th scope="col">{{ l.repeated }}</th>
          <th scope="col">{{ t.workflows.monitor.cost }}</th>
          <th scope="col">{{ t.workflows.monitor.history }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="{ node, runs, figures } in workflow.steps" :key="node.id">
          <th scope="row">{{ node.name || node.id }}</th>
          <template v-if="figures">
            <td>{{ formatDuration(figures.work) }}</td>
            <td>{{ formatDuration(figures.wait) }}</td>
            <td>{{ percent(figures.repeated) }}</td>
            <td>{{ figures.cost ?? t.workflows.monitor.missing }}</td>
          </template>
          <td v-else colspan="4">{{ l.few }}</td>
          <td>{{ runs }}</td>
        </tr>
      </tbody>
    </table>
    <a class="button" download="workflow-metrics.json" :href="url">{{ l.export }}</a>
  </details>
</template>
<style scoped>
.metrics {
  padding: 10px 16px;
  border-bottom: 1px solid var(--line);
  max-height: 35%;
  overflow: auto;
}
summary {
  font-weight: 600;
  cursor: pointer;
}
table {
  width: 100%;
  margin: 8px 0;
  border-collapse: collapse;
}
caption,
th,
td {
  padding: 4px 8px 4px 0;
  text-align: left;
}
thead th {
  color: var(--muted);
}
tbody th {
  font-weight: 400;
}
td {
  font-variant-numeric: tabular-nums;
}
</style>
