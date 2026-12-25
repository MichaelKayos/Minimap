<script setup lang="ts">
/**
 * Die letzten Aufrufe eines Servers (mcp-server/07, Q4, Q27): Zeit, Werkzeug, Dauer und *ok* oder der Grund als Wort,
 * neueste zuerst, bis zu 200 in einer Liste fester Höhe mit stehendem Kopf. Ein Grund steht fett, rot nur ein
 * Fehlschlag.
 */
import { computed } from 'vue'
import { reasonWords } from '../../../../shared/agent-api/reason-words'
import type { McpCallEntry } from '../../../../shared/mcp/monitor'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { callLabel, clockTime, isFailedOutcome } from '../../settings/mcp-server-rows'

defineProps<{ calls: readonly McpCallEntry[] }>()

const t = useMessages()
const words = computed(() => t.value.mcpServer.server)
/** Die Gründe von `extensions` und `inbox`, dazu die eine Tabelle der Agenten-API. */
const results = computed<Readonly<Record<string, string>>>(() => ({ ...reasonWords(t.value), ...words.value.results }))
const clock = (at: number): string => clockTime(at, currentLanguage(), true)
</script>

<template>
  <div class="calls" tabindex="0" :aria-label="words.recent">
    <table>
      <thead>
        <tr>
          <th scope="col">{{ words.columns.time }}</th>
          <th scope="col">{{ words.columns.tool }}</th>
          <th scope="col" class="duration">{{ words.columns.duration }}</th>
          <th scope="col">{{ words.columns.result }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(call, index) in calls" :key="index">
          <td class="number">{{ clock(call.at) }}</td>
          <td class="tool">{{ callLabel(call, words.glanceTaken) }}</td>
          <td class="number duration">{{ words.duration(Math.round(call.durationMs)) }}</td>
          <td :class="{ refused: call.outcome !== 'ok', failed: isFailedOutcome(call.outcome) }">
            {{ results[call.outcome] ?? call.outcome }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
/* Die letzten Aufrufe (bis zu 200) rollen in fester Höhe; der Kopf bleibt stehen. */
.calls {
  max-height: 240px;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-s);
}

th {
  position: sticky;
  top: 0;
  padding: 6px 10px;
  color: var(--muted);
  font-weight: 600;
  text-align: left;
  background: var(--inset);
}

td {
  padding: 4px 10px;
  border-top: 1px solid var(--line);
}

.number {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.duration {
  text-align: right;
}

/* Ein Grund ist kein Fehler der App: Text statt Grau; rot nur „fehlgeschlagen“. */
td.refused {
  font-weight: 600;
}

.tool {
  font-family: var(--mono);
  overflow-wrap: anywhere;
}

td.failed {
  color: var(--red);
}
</style>
