<script setup lang="ts">
import { computed } from 'vue'
import { measured, failures } from '../../../../shared/harness/metrics'
import { waterfall } from '../../../../shared/harness/trace'
import RunIntervals from './RunIntervals.vue'
import { timeSpan, clockTime, formatElapsed } from './run-time'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import { currentLocale } from '../../composables/use-i18n'
import type { Turn } from '../../../../shared/harness/turns'
const props = defineProps<{ turn: Turn; visible: boolean; group: string | undefined }>()
defineEmits<{ clear: [] }>()
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const scale = computed(() => timeSpan(props.turn))
const legend = computed(() => (scale.value.span ? c.value.overlap : c.value.noScale))
const ticks = computed(() => (scale.value.span ? [0, 0.5, 1] : []))
function duration(value?: number) {
  return value == null ? c.value.unknown : formatElapsed(value, currentLocale(), c.value)
}
const incidents = computed(() => failures(props.turn))
const all = computed(() =>
  waterfall(props.turn).map((step) => ({
    ...step,
    kindLabel: step.action ?? step.kind,
    stamp: clockTime(step.at, currentLocale()) || c.value.undated,
    status: step.label || state(step.state),
    retry: incidents.value.recovered.has(step.index) ? c.value.recovered : c.value.retryCount
  }))
)
const steps = computed(() => (props.group ? all.value.filter((step) => step.kindLabel === props.group) : all.value))
function position(step: Turn['steps'][number]) {
  const { start, span } = scale.value
  if (step.at == null || start === null || !span) return undefined
  return { left: (100 * (step.at - start)) / span + '%', width: (100 * (measured(step, props.turn) ?? 0)) / span + '%' }
}
function state(text: string) {
  return Object.entries(c.value).find(([key]) => key === text)?.[1] ?? text
}
</script>
<template>
  <RunIntervals :turn="turn" />
  <p class="caption">{{ legend }}</p>
  <button class="button small" v-if="group" @click="$emit('clear')">{{ c.allSteps }}</button>
  <div class="axis">
    <span v-for="ratio in ticks" :key="ratio">{{ duration(scale.span * ratio) }}</span>
  </div>
  <ol>
    <li v-for="(step, i) in steps" :key="i">
      <div class="action">
        <time>{{ step.stamp }}</time>
        <strong>{{ c[step.kindLabel] }}</strong>
        <span>{{ step.status }}</span>
        <span class="track" aria-hidden="true"
          ><i v-if="position(step)" :style="position(step)" :class="[step.state, step.kindLabel]"
        /></span>
        <span>{{ duration(measured(step, props.turn)) }}</span>
      </div>
      <small v-if="incidents.attempts.has(step.index)">{{ step.retry }}</small>
      <template v-if="visible"
        ><strong>{{ step.name }}</strong>
        <pre v-if="step.output">{{ step.output }}</pre>
      </template>
    </li>
    <li v-if="!steps.length">{{ c.unknown }}</li>
  </ol>
</template>
<style scoped>
.axis {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  border-bottom: 1px solid var(--line);
  margin-top: 10px;
}
ol {
  padding: 0;
  margin-top: 0;
  list-style: none;
  font-variant-numeric: tabular-nums;
}
li {
  padding: 8px 0;
  border-top: 1px solid var(--line);
}
.action {
  display: grid;
  align-items: center;
  gap: 6px;
  grid-template-columns: auto 1fr 1fr auto;
}
time,
span,
p {
  color: var(--muted);
}
.track {
  grid-row: 2;
  grid-column: 1/-1;
  position: relative;
  background: var(--line);
  height: 5px;
  border-radius: 4px;
  overflow: hidden;
}
i {
  position: absolute;
  height: 100%;
  min-width: 3px;
  background: var(--accent);
  border-radius: 4px;
}
i.call {
  background: var(--stage-violet);
}
i.read {
  background: var(--stage-teal);
}
i.permission,
i.file {
  background: var(--stage-violet);
}
i.failed {
  background: var(--danger);
}
@container (max-width:460px) {
  .action {
    grid-template-columns: 1fr 1fr;
  }
  .track {
    grid-row: 3;
  }
}
</style>
