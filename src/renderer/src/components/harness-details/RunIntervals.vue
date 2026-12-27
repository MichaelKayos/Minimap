<script setup lang="ts">
import { computed } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import type { Turn } from '../../../../shared/harness/turns'
import { failures, timings } from '../../../../shared/harness/metrics'
import { formatElapsed } from './run-time'
import { currentLocale } from '../../composables/use-i18n'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)
const props = defineProps<{ turn: Turn }>()
const incidents = computed(() => failures(props.turn))
function offset(at: number | undefined) {
  const start = props.turn.at
  return at != null && start != null && at >= start ? at - start : undefined
}
const spans = computed(() => {
  const t = timings(props.turn)
  return [
    [c.value.setup, offset(props.turn.startedAt)],
    [c.value.responseTime, offset(props.turn.firstOutput)],
    [c.value.calls, t.model],
    [c.value.toolTime, t.tools],
    [c.value.wait, t.wait]
  ] as const
})
const issues = computed(() => incidents.value.failed + incidents.value.denied + incidents.value.attempts.size)
</script>
<template>
  <div class="times">
    <template v-for="[name, ms] in spans" :key="name">
      <span v-if="ms != null">{{ name }} <b>{{ formatElapsed(ms, currentLocale(), c) }}</b></span>
    </template>
  </div>
  <p v-if="turn.failure" role="status">{{ c.failed }} · {{ turn.failure }}</p>
  <details v-if="issues" class="incidents">
    <summary>{{ c.failures }} · {{ incidents.failed }} <span>{{ c.denied }} · {{ incidents.denied }}</span></summary>
    <p>
      {{ c.retryCount }} · {{ incidents.attempts.size }} <span>{{ c.recovered }} · {{ incidents.recovered.size }}</span>
    </p>
    <p class="caption">{{ c.retryHint }}</p>
  </details>
</template>
<style scoped>
.incidents span {
  margin-inline-start: 12px;
}
.times {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  color: var(--muted);
}
b {
  color: var(--text);
  margin-left: 4px;
}
summary {
  cursor: pointer;
  color: var(--amber);
  margin: 8px 0;
}
</style>
