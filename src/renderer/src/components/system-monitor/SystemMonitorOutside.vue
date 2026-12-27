<script setup lang="ts">
/**
 * „Nicht von Minimap“ auf der Seite „Systemmonitor“ (systemmonitor/03, Spec
 * Q24, Q31): eine Zeile „Claude Code (Hintergrunddienst)“, nur zum Lesen.
 * Die Werte sind eine Schätzung („etwa“); ohne sie steht „nicht gefunden“ oder
 * „nicht verfügbar“ da. Kein Knopf, keine Aufschlüsselung je Session.
 */
import { useMessages } from '../../composables/use-i18n'
import type { ClaudeCodeRow } from '../../system-monitor/claude-code-row'
import SystemMonitorHead from './SystemMonitorHead.vue'
import SystemMonitorLine from './SystemMonitorLine.vue'

defineProps<{ row: ClaudeCodeRow; line: { width: number; height: number } }>()

const t = useMessages()
</script>

<template>
  <h2 id="system-monitor-outside" class="section-title">{{ t.systemMonitor.claudeCode.title }}</h2>
  <table class="monitor-table outside-table" aria-labelledby="system-monitor-outside">
    <caption class="visually-hidden">
      {{ t.systemMonitor.claudeCode.caption }}
    </caption>
    <SystemMonitorHead />
    <tbody>
      <tr>
        <th scope="row" class="name">
          <span class="truncate" :title="row.name">{{ row.name }}</span>
        </th>
        <td>{{ row.kind }}</td>
        <td v-if="row.word" colspan="4" class="outside-word">{{ row.word }}</td>
        <template v-else>
          <td class="number"></td>
          <td class="number">{{ row.cpu }}</td>
          <td class="number">{{ row.memory }}</td>
          <td class="history">
            <SystemMonitorLine :samples="row.samples" :label="row.history" :line="line" />
          </td>
        </template>
      </tr>
    </tbody>
  </table>
  <p v-if="row.basis" class="outside-note">{{ row.basis }}</p>
</template>

<style scoped src="./system-monitor.css"></style>
