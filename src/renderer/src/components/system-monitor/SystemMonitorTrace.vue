<script setup lang="ts">
import type { Observation } from '../../../../shared/diagnostics/observation'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ observations: readonly Observation[] }>()
const t = useMessages()
</script>

<template>
  <details class="trace">
    <summary>{{ t.systemMonitor.trace.title }}</summary>
    <ul>
      <li v-for="row in observations" :key="row.spanId">
        <strong>{{ t.systemMonitor.trace.operation[row.operation] }}</strong>
        <span>{{ t.systemMonitor.trace.duration(row.durationMs) }}</span>
        <span>{{ t.systemMonitor.trace.level[row.level] }} · {{ t.systemMonitor.trace.outcome[row.outcome] }}</span>
        <small>{{ t.systemMonitor.trace.span(row.spanId, row.parentSpanId) }}</small>
      </li>
    </ul>
    <small v-if="observations[0]">{{
      t.systemMonitor.trace.id(observations[0].source, observations[0].traceId, observations[0].timestamp)
    }}</small>
  </details>
</template>

<style scoped>
.trace {
  margin-block: 16px;
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
ul {
  padding: 0;
  margin-block: 8px;
}
li {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  align-items: baseline;
  padding-block: 6px;
  border-bottom: 1px solid var(--line);
  font-variant-numeric: tabular-nums;
}
small {
  color: var(--muted);
  font-size: var(--text-s);
}
li small {
  margin-inline-start: auto;
}
</style>
