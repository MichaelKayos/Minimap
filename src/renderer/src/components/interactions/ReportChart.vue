<script setup lang="ts">
/**
 * Das Diagramm eines Berichts (agent-driven-interactions/30): je Zustand ein Balken mit der Zahl der Befunde und
 * darunter dieselben Befunde wie in der Tabelle, mit denselben IDs. Die Tabelle ist seine lesbare Alternative; der
 * Balken selbst ist Zierde, Zahl und Zustand stehen als Text daneben.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { EvidenceState, FindingRow } from '../../interactions/report-view'

const props = defineProps<{
  groups: { state: EvidenceState; ids: string[] }[]
  rows: FindingRow[]
  selected: string | undefined
}>()
const emit = defineEmits<{ select: [id: string] }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.report)
const total = computed(() => Math.max(1, props.rows.length))
const textOf = (id: string) => props.rows.find((row) => row.finding.id === id)?.finding.text ?? id
</script>

<template>
  <ul class="compact-list report-chart" data-test="report-chart" :aria-label="t.chart">
    <li v-for="group in groups" :key="group.state" :data-state="group.state">
      <span class="bar">
        <span class="label">{{ t.state[group.state] }}</span
        ><span class="track" aria-hidden="true"><i :style="{ width: (group.ids.length / total) * 100 + '%' }" /></span
        ><span class="value">{{ group.ids.length }}</span>
      </span>
      <span class="ids">
        <button
          v-for="id in group.ids"
          :key="id"
          class="button quiet small"
          type="button"
          :data-id="id"
          :aria-pressed="id === selected"
          @click="emit('select', id)"
        >
          <span dir="auto">{{ textOf(id) }}</span>
        </button>
      </span>
    </li>
  </ul>
</template>

<style scoped>
.report-chart li {
  display: grid;
  gap: 2px;
}
.bar {
  display: grid;
  grid-template-columns: minmax(8ch, 16ch) 1fr auto;
  align-items: center;
  gap: 8px;
}
.track {
  height: 8px;
  border-radius: 2px;
  background: var(--line);
}
.track i {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: var(--accent);
}
[data-state='evidenced'] .track i {
  background: var(--green);
}
li:not([data-state='evidenced']) .track i {
  background: var(--amber);
}
.value {
  font-variant-numeric: tabular-nums;
}
.ids {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 6px;
}
@media (forced-colors: active) {
  .track i,
  li:not([data-state='evidenced']) .track i,
  [data-state='evidenced'] .track i {
    background: CanvasText;
  }
}
</style>
