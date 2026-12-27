<script setup lang="ts">
import { computed } from 'vue'
import type { ExtensionSample } from '../../../../shared/diagnostics/extension'
import { useHistoryMessages } from '../../composables/use-history-messages'
import { currentLanguage } from '../../composables/use-i18n'
const props = defineProps<{ samples: ExtensionSample[] }>()
const rows = computed(() => props.samples.slice().reverse())
const t = useHistoryMessages()
</script>
<template>
  <details>
    <summary>{{ t.extensions }} ({{ rows.length }})</summary>
    <table class="monitor-table" :aria-label="t.extensions">
      <thead>
        <tr>
          <th>{{ t.source }}</th>
          <th>{{ t.operationLabel }}</th>
          <th>{{ t.result }}</th>
          <th>{{ t.elapsed }}</th>
          <th>{{ t.trace }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="sample in rows" :key="sample.traceId">
          <td>{{ sample.extension }} · {{ sample.generation }}</td>
          <td>{{ sample.operation }}</td>
          <td>{{ t.extensionResult[sample.outcome] }}</td>
          <td>{{ t.duration(sample.durationMs) }}</td>
          <td :title="sample.traceId">
            {{ new Date(sample.timestamp).toLocaleTimeString(currentLanguage()) }} · {{ sample.traceId.slice(0, 8) }}
          </td>
        </tr>
      </tbody>
    </table>
  </details>
</template>
<style scoped>
summary {
  cursor: pointer;
  padding: 12px 0;
}
table {
  width: 100%;
  text-align: start;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
th,
td {
  text-align: start;
  padding: 6px;
}
</style>
