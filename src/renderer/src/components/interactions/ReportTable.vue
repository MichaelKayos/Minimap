<script setup lang="ts">
/**
 * Die Tabelle der Befunde eines Berichts (agent-driven-interactions/30): je Befund ein Knopf zum Beleg, der Zustand
 * des Belegs als Wort und die Quelle. Pfeil auf und ab gehen zur Nachbarzeile und zeigen ihren Beleg, ohne den Fokus
 * aus der Tabelle zu nehmen. Mit `picks` (Ticket 31) wählt ein Kästchen je Zeile den Befund für den Folgeauftrag; die
 * Auswahl gehört dem Bericht, nicht der gezeigten Liste.
 */
import { computed, nextTick, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { pickOf, type Picks } from '../../interactions/report-picks'
import { neighbour, type FindingRow } from '../../interactions/report-view'

const props = defineProps<{ rows: FindingRow[]; selected: string | undefined; picks?: Picks | undefined }>()
const emit = defineEmits<{ select: [id: string, focus?: boolean]; pick: [id: string, picked: boolean] }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.report)
const table = useTemplateRef<HTMLElement>('table')

const sourceOf = (row: FindingRow): string =>
  row.spot ? t.value.location(row.spot.path, row.spot.target?.line) : (row.finding.source ?? t.value.noSource)

async function move(step: 1 | -1, from: string): Promise<void> {
  const next = neighbour(
    props.rows.map((row) => row.finding.id),
    from,
    step
  )
  if (next === undefined || next === from) return
  emit('select', next, false)
  await nextTick()
  table.value?.querySelector<HTMLButtonElement>(`button[data-id="${CSS.escape(next)}"]`)?.focus()
}
</script>

<template>
  <div ref="table" class="scroll" tabindex="-1" role="region" :aria-label="t.findings">
    <table data-test="report-table">
      <thead>
        <tr>
          <th v-if="picks" scope="col">{{ t.pick }}</th>
          <th scope="col">{{ t.finding }}</th>
          <th scope="col">{{ t.evidence }}</th>
          <th scope="col">{{ t.source }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.finding.id"
          :data-selected="row.finding.id === selected || undefined"
          :data-state="row.state"
        >
          <td v-if="picks" class="pick">
            <input
              type="checkbox"
              :checked="pickOf(picks, row.finding.id).picked"
              :aria-label="`${t.pick}: ${row.finding.text}`"
              :data-test="`pick-${row.finding.id}`"
              @change="emit('pick', row.finding.id, ($event.target as HTMLInputElement).checked)"
            />
          </td>
          <th scope="row">
            <button
              class="button quiet small"
              type="button"
              :data-id="row.finding.id"
              :aria-pressed="row.finding.id === selected"
              @click="emit('select', row.finding.id)"
              @keydown.down.prevent="move(1, row.finding.id)"
              @keydown.up.prevent="move(-1, row.finding.id)"
            >
              <span dir="auto">{{ row.finding.text }}</span>
            </button>
          </th>
          <td class="state" :class="{ open: row.state !== 'evidenced' }">{{ t.state[row.state] }}</td>
          <td class="source" dir="auto">{{ sourceOf(row) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.scroll {
  overflow-x: auto;
  max-width: 100%;
}
table {
  border-collapse: collapse;
  font-size: var(--text-s);
}
th,
td {
  padding: 2px 8px;
  border-bottom: 1px solid var(--line);
  text-align: start;
  vertical-align: top;
}
th button {
  text-align: start;
  white-space: normal;
}
tr[data-selected] {
  background: var(--selected);
}
.state {
  white-space: nowrap;
}
.pick {
  width: 1%;
}
.state.open {
  color: var(--amber);
}
.source {
  color: var(--muted);
  overflow-wrap: anywhere;
}
</style>
