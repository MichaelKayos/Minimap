<script setup lang="ts">
import { useHistoryMessages } from '../../composables/use-history-messages'
import type { traceView } from '../../system-monitor/trace-history'

defineProps<{ stats: ReturnType<typeof traceView>['stats'] }>()
const t = useHistoryMessages()
</script>

<template>
  <div class="stats">
    <table :aria-label="t.history">
      <thead>
        <tr>
          <th scope="col">{{ t.operationLabel }}</th>
          <th scope="col">{{ t.count }}</th>
          <th scope="col">{{ t.errors }}</th>
          <th scope="col">{{ t.measured }}</th>
          <th scope="col">{{ t.missing }}</th>
          <th scope="col">{{ t.mean }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in stats" :key="row.operation">
          <th scope="row">{{ t.operation[row.operation] }}</th>
          <td>{{ row.count }}</td>
          <td>{{ row.errors }}</td>
          <td>{{ row.measured }}</td>
          <td>{{ row.missing }}</td>
          <td>{{ row.mean === undefined ? t.noDuration : t.duration(row.mean) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
thead {
  color: var(--muted);
  font-size: var(--text-s);
}
.stats {
  overflow: auto;
}
table {
  border-collapse: collapse;
  width: 100%;
  white-space: nowrap;
}
th,
td {
  padding: 6px 8px;
  text-align: end;
  border-bottom: 1px solid var(--line);
}
th:first-child {
  text-align: start;
}
th {
  font-weight: 600;
}
</style>
