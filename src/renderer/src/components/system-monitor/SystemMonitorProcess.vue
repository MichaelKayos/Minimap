<script setup lang="ts">
/**
 * Eine Zeile Prozess auf der Seite „Systemmonitor“: Name, Art, PID, CPU,
 * Speicher und Linie. `child` rückt sie unter ihr Terminal ein; ohne Text für
 * die Linie (keine CPU) bleibt die Zelle leer.
 */
import type { HistorySample } from '../../system-monitor/monitor-rows'
import SystemMonitorLine from './SystemMonitorLine.vue'

defineProps<{
  row: {
    pid: number
    name: string
    kind: string
    cpu: string
    memory: string
    history: string
    samples: readonly HistorySample[]
  }
  line: { width: number; height: number }
  child?: boolean
}>()
</script>

<template>
  <tr>
    <th scope="row" class="name" :class="{ child }">
      <span class="truncate" :title="row.name">{{ row.name }}</span>
    </th>
    <td>{{ row.kind }}</td>
    <td class="number">{{ row.pid }}</td>
    <td class="number">{{ row.cpu }}</td>
    <td class="number">{{ row.memory }}</td>
    <td class="history">
      <SystemMonitorLine v-if="row.history" :samples="row.samples" :label="row.history" :line="line" />
    </td>
  </tr>
</template>

<style scoped src="./system-monitor.css"></style>
