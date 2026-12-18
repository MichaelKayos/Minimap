<script setup lang="ts">
/**
 * Die Terminals auf der Seite „Systemmonitor“ (systemmonitor/02, Spec Q24,
 * Q25): je Ordner die Terminals mit Art als Wort, darunter ihre Prozesse mit
 * CPU, Speicher und Linie. Die einzige Aktion ist „Zeigen“: Der Hauptprozess
 * holt das Fenster des Terminals nach vorn, auch aus dem Tray, und öffnet dort
 * sein Feld. Nichts hier beendet einen Prozess.
 */
import type { TerminalId } from '../../../../shared/brands'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { reportError } from '../../errors/report-error'
import type { TerminalRowGroup } from '../../system-monitor/terminal-rows'
import SystemMonitorHead from './SystemMonitorHead.vue'
import SystemMonitorProcess from './SystemMonitorProcess.vue'

defineProps<{ groups: TerminalRowGroup[]; line: { width: number; height: number } }>()

const t = useMessages()

/** Ist das Terminal inzwischen zu, geschieht nichts; der nächste Stand nimmt es weg. */
function show(terminalId: TerminalId): void {
  void api.monitor.show({ terminalId }).catch((error: unknown) => reportError('Systemmonitor: Terminal zeigen', error))
}
</script>

<template>
  <h2 id="system-monitor-terminals" class="section-title">{{ t.systemMonitor.terminals.title }}</h2>
  <p v-if="!groups.length" class="terminals-none">{{ t.systemMonitor.terminals.none }}</p>
  <table v-else class="monitor-table" aria-labelledby="system-monitor-terminals">
    <caption class="visually-hidden">
      {{ t.systemMonitor.terminals.caption }}
    </caption>
    <SystemMonitorHead />
    <tbody v-for="group in groups" :key="group.key">
      <tr>
        <th scope="rowgroup" colspan="6" class="folder">
          <span class="truncate" :title="group.path">{{ group.folder }}</span>
        </th>
      </tr>
      <template v-for="terminal in group.terminals" :key="terminal.terminalId">
        <tr class="terminal">
          <th scope="row" class="name">
            <span class="truncate" :title="terminal.name">{{ terminal.name }}</span>
          </th>
          <td>{{ terminal.kind }}</td>
          <td colspan="4" class="terminal-end">
            <span v-if="terminal.note" class="note">{{ terminal.note }}</span>
            <button
              type="button"
              class="button quiet show"
              :aria-label="terminal.showLabel"
              @click="show(terminal.terminalId)"
            >
              {{ t.systemMonitor.terminals.show }}
            </button>
          </td>
        </tr>
        <SystemMonitorProcess v-for="row in terminal.processes" :key="row.pid" :row="row" :line="line" child />
      </template>
    </tbody>
  </table>
</template>

<style scoped src="./system-monitor.css"></style>
