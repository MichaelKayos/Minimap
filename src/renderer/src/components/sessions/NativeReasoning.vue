<script setup lang="ts">
import { computed } from 'vue'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import type { ReasoningRow } from '../../sessions/native-reasoning-timeline'

// Überlegung des Modells (native-agent-sessions/56): eingeklappt, ohne Animation und ohne selbsttätiges Aufklappen.
// Der Inhalt liegt in keinem Live-Bereich; aufgeklappt wird nur auf Klick oder mit der Tastatur.
const props = defineProps<{ row: ReasoningRow }>()
const messages = useMessages()
const label = computed(() => {
  const t = messages.value.nativeReasoning
  const { state, durationMs } = props.row
  if (state === 'running') return t.running
  const seconds = new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 1 }).format(durationMs / 1000)
  const duration = messages.value.nativeExecution.elapsed(seconds)
  return state === 'done' ? t.done(duration) : t.interrupted(duration)
})
</script>
<template>
  <details v-if="row.text" class="reasoning">
    <summary data-find-text>{{ label }}</summary>
    <p class="thought">{{ row.text }}</p>
  </details>
  <p v-else class="reasoning">{{ label }}</p>
</template>
<style scoped>
.reasoning {
  min-width: 0;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.6;
}
summary {
  cursor: pointer;
}
summary:hover {
  color: var(--text);
}
.thought {
  margin: 6px 0 0 4px;
  padding-left: 12px;
  border-left: 1px solid var(--line);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
