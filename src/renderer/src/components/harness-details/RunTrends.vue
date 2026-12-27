<script setup lang="ts">
import { computed, ref } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { TurnRow } from '../../../../shared/harness/turns'
import SessionSummary from './SessionSummary.vue'
import { totals } from '../../../../shared/harness/metrics'
import { formatElapsed } from './run-time'
import { currentLocale } from '../../composables/use-i18n'
import { formatUsd } from '../../costs/format'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const props = defineProps<{ rows: TurnRow[]; selected: string; session: string; terminal: boolean }>()
defineEmits<{ inspect: [key: string] }>()
const options = ['duration', 'cost', 'tokens', 'tools', 'failures'] as const
const metric = ref<(typeof options)[number]>('duration')
const summary = computed(() => totals(props.rows))
function value(row: TurnRow) {
  const key = metric.value
  return key === 'tools' ? row.tools : row.metrics?.[key]
}
function format(n: number | null | undefined) {
  if (n == null) return c.value.unknownData
  if (metric.value === 'cost') return formatUsd(n)
  return metric.value === 'duration' ? formatElapsed(n, currentLocale(), c.value) : n.toLocaleString()
}
const chart = computed(() => {
  const max = Math.max(...props.rows.map((row) => value(row) ?? 0))
  return [...props.rows]
    .reverse()
    .map((row) => ({ row, label: format(value(row)), width: max ? (100 * (value(row) ?? 0)) / max : 0 }))
})
</script>
<template>
  <section>
    <SessionSummary v-if="session && !terminal" :key="session" :session="session" />
    <strong>{{ c.currentPage }} · {{ rows.length }}</strong>
    <div class="measure">{{ c.progress }}<b>{{ summary.done }} / {{ summary.count }}</b></div>
    <div class="measure">
      {{ c.average
      }}<b>{{ summary.average == null ? c.unknown : formatElapsed(summary.average, currentLocale(), c) }}</b>
    </div>
    <div class="measure">
      {{ c.priced }} · {{ summary.priced }} / {{ summary.count
      }}<b>{{ summary.priced ? formatUsd(summary.cost) : c.unknown }}</b>
    </div>
    <p class="caption">{{ c.scopeHint }}</p>
    <label
      >{{ c.trendMetric }}
      <select v-model="metric">
        <option v-for="key in options" :key="key" :value="key">{{ c[key] }}</option>
      </select></label
    >
    <button
      v-for="point in chart"
      :key="point.row.key"
      :aria-current="selected === point.row.key"
      @click="$emit('inspect', point.row.key)"
    >
      <span>{{ point.row.provider }} · {{ point.row.ordinal }}<br />{{ c[point.row.status] }}</span>
      <span class="rail"><i :style="{ width: point.width + '%' }" /></span>
      <b>{{ point.label }}</b>
    </button>
  </section>
</template>
<style scoped>
select {
  color: inherit;
  background: var(--inset);
  padding: 6px;
  border: 1px solid var(--line);
  margin: 8px;
}
button {
  display: grid;
  grid-template-columns: 1fr 2fr 1fr;
  width: 100%;
  text-align: left;
  gap: 12px;
  align-items: center;
  color: inherit;
  font: inherit;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--line);
  padding: 6px;
  cursor: pointer;
}
button[aria-current='true'] {
  background: var(--selected);
  box-shadow: inset 3px 0 var(--accent);
}
button:hover {
  background: var(--hover);
}
b {
  text-align: right;
}
</style>
