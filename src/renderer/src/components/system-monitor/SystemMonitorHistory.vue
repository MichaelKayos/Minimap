<script setup lang="ts">
import { useHistoryMessages } from '../../composables/use-history-messages'
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { traceView, traceDetails, type TraceHistory } from '../../system-monitor/trace-history'
import SystemMonitorStats from './SystemMonitorStats.vue'
import SystemMonitorSteps from './SystemMonitorSteps.vue'

const props = defineProps<{ history: TraceHistory }>()
const messages = useMessages()
const monitor = computed(() => messages.value.systemMonitor)
const t = useHistoryMessages()
const source = ref(0)
const seconds = ref(60)
const result = ref<'' | 'ok' | 'unavailable'>('')
const selected = ref('')
const view = computed(() =>
  traceView(props.history, { source: source.value, seconds: seconds.value, result: result.value })
)
const current = computed(() =>
  selected.value ? view.value.traces.find((row) => row.traceId === selected.value) : view.value.traces[0]
)
const steps = computed(() => traceDetails(props.history, current.value?.traceId ?? ''))
const emptyMessage = computed(() => (selected.value ? t.value.outside : t.value.empty))
const outsideFilter = computed(() => selected.value && !current.value)
function sourceLabel(instance: number) {
  const label = `${monitor.value.title} · ${instance}`
  return instance === view.value.active ? label : `${label} ${t.value.inactive}`
}
const available = computed(
  () => props.history.ticks.some((tick) => tick.steps.length) || !!selected.value || !!source.value
)
</script>

<template>
  <details v-if="available" class="trace-history">
    <summary>{{ t.history }}</summary>
    <div class="filters">
      <label
        >{{ t.source }}
        <select v-model="source" name="source">
          <option :value="0">{{ t.all }}</option>
          <option v-for="instance in view.sources" :key="instance" :value="instance">
            {{ sourceLabel(instance) }}
          </option>
        </select>
      </label>
      <label
        >{{ t.period }}
        <select v-model="seconds" name="period">
          <option v-for="n in [10, 30, 60]" :key="n" :value="n">{{ t.seconds(n) }}</option>
        </select>
      </label>
      <label
        >{{ t.result }}
        <select v-model="result" name="result">
          <option value="">{{ t.all }}</option>
          <option v-for="(label, key) in t.outcome" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
    </div>
    <SystemMonitorStats :stats="view.stats" />
    <p>{{ t.gaps(view.missing, history.dropped) }}</p>
    <label
      >{{ t.trace }}
      <select name="trace" v-model="selected">
        <option value="">{{ t.latest }}</option>
        <option v-if="outsideFilter" :value="selected">{{ selected }}</option>
        <option v-for="row in view.traces" :key="row.traceId" :value="row.traceId">
          {{ t.time(row.timestamp) }} · {{ monitor.title }} {{ row.instance }} · {{ row.traceId.slice(0, 8) }}
        </option>
      </select>
    </label>
    <article v-if="current">
      <p>{{ t.time(current.timestamp) }} · {{ monitor.title }} {{ current.instance }} · {{ current.traceId }}</p>
      <SystemMonitorSteps :steps="steps" />
    </article>
    <p v-else>{{ emptyMessage }}</p>
  </details>
  <p v-else>{{ t.gaps(view.missing, history.dropped) }}</p>
</template>

<style scoped>
.trace-history {
  margin-block: 16px;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
summary {
  font-weight: 600;
  cursor: pointer;
}
.filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  gap: 12px;
  margin-block: 12px;
}
label {
  display: grid;
  gap: 4px;
  min-width: 0;
}
select {
  width: 100%;
  min-width: 0;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  padding: 6px 8px;
}
label,
p {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
