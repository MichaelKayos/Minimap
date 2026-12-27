<script setup lang="ts">
import { computed, ref } from 'vue'
import type { NativeEvent } from '../../../../shared/sessions/native-session'
import { useInterval } from '../../composables/use-dom-event'
import { currentLocale, useMessages } from '../../composables/use-i18n'
const props = defineProps<{ tool: Extract<NativeEvent, { kind: 'tool' }>['tool'] }>()
const messages = useMessages()
const now = ref(Date.now())
const running = () => props.tool.status === 'running' && props.tool.observedAt !== undefined
useInterval(
  () => {
    now.value = Date.now()
  },
  1000,
  running
)
const elapsed = computed(() => {
  const { observedAt, durationMs } = props.tool
  const ms = running() && observedAt !== undefined ? Math.max(0, now.value - observedAt) : durationMs
  if (ms === undefined) return undefined
  return messages.value.nativeExecution.elapsed(
    new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: running() ? 0 : 1 }).format(ms / 1000)
  )
})
</script>
<template><span v-if="elapsed" class="elapsed">{{ elapsed }}</span></template>
<style scoped>
.elapsed {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  font-size: var(--text-s);
  margin-inline-start: 8px;
}
</style>
