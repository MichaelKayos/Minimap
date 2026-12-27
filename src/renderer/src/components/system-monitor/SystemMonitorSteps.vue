<script setup lang="ts">
import { useHistoryMessages } from '../../composables/use-history-messages'
import type { traceDetails } from '../../system-monitor/trace-history'

defineProps<{ steps: ReturnType<typeof traceDetails> }>()
const t = useHistoryMessages()
</script>

<template>
  <div v-for="step in steps" :key="step.spanId" class="step">
    <strong>{{ t.operation[step.operation] }}</strong> · {{ t.duration(step.durationMs) }} · {{ t.level[step.level] }} ·
    {{ t.outcome[step.outcome] }}
    <div v-if="step.parent">{{ t.parent }} · {{ t.operation[step.parent] }}</div>
    <div v-if="step.children.length">
      {{ t.children }} · {{ step.children.map((name) => t.operation[name]).join(', ') }}
    </div>
  </div>
</template>

<style scoped>
.step div {
  color: var(--muted);
  font-size: var(--text-s);
}
.step {
  padding-block: 6px;
  border-top: 1px solid var(--line);
}
</style>
