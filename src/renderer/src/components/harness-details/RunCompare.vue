<script setup lang="ts">
import { computed, ref } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { Turn } from '../../../../shared/harness/turns'
import { metrics } from '../../../../shared/harness/metrics'
import { formatElapsed } from './run-time'
import { currentLocale } from '../../composables/use-i18n'
import { formatUsd } from '../../costs/format'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const props = defineProps<{ turn: Turn; baseline: Turn | undefined }>()
defineEmits<{ remember: []; clear: [] }>()
const visible = ref(false)
const keys = ['elapsed', 'tools', 'failed', 'files', 'added', 'removed'] as const
function values(t: Turn) {
  const m = metrics(t)
  return {
    ...m,
    elapsed: m.elapsed == null ? c.value.unknown : formatElapsed(m.elapsed, currentLocale(), c.value),
    cost: t.costUSD == null ? c.value.unknown : formatUsd(t.costUSD),
    input: t.inputTokens ?? c.value.unknown,
    output: t.outputTokens ?? c.value.unknown,
    model: t.model || t.provider,
    outcome: c.value[t.status]
  }
}
const pair = computed(() => (props.baseline ? [values(props.baseline), values(props.turn)] : []))
const labels = ['model', 'outcome', ...keys, 'input', 'output', 'cost'] as const
function files(t: Turn) {
  return t.changes
    ?.map((file) => file.path + ' · ' + (file.verified ? '+' + file.added + ' −' + file.removed : c.value.observed))
    .join('\n')
}
const same = computed(() => props.baseline?.key === props.turn.key && props.baseline.revision === props.turn.revision)
function name(t: Turn) {
  return t.provider + ' · ' + c.value.turn + ' ' + t.ordinal
}
</script>
<template>
  <section>
    <button class="button small" @click="$emit('remember')">{{ c.pinBase }}</button>
    <button v-if="baseline" class="button small" @click="$emit('clear')">{{ c.clearBase }}</button>
    <p v-if="!baseline">{{ c.compareHint }}</p>
    <p v-else-if="same">{{ c.pickOther }}</p>
    <template v-else>
      <table>
        <thead>
          <tr>
            <th>{{ c.trendMetric }}</th>
            <th>{{ c.baseline }}<br />{{ name(baseline) }}</th>
            <th>{{ c.candidate }}<br />{{ name(turn) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="key in labels" :key="key">
            <th>{{ c[key] }}</th>
            <td>{{ pair[0]?.[key] }}</td>
            <td>{{ pair[1]?.[key] }}</td>
          </tr>
        </tbody>
      </table>
      <button class="button small" @click="visible = !visible">{{ visible ? c.hide : c.sensitive }}</button>
      <div v-if="visible" class="texts">
        <div v-for="(item, i) in [baseline, turn]" :key="i">
          <b>{{ name(item) }}</b>
          <pre>{{ item.prompt }}</pre>
          <pre>{{ item.output }}</pre>
          <pre>{{ files(item) }}</pre>
        </div>
      </div>
    </template>
  </section>
</template>
<style scoped>
table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  margin: 12px 0;
}
th,
td {
  text-align: left;
  vertical-align: top;
  padding: 7px;
  border-bottom: 1px solid var(--line);
}
button {
  margin: 4px;
}
.texts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 16px;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}
</style>
