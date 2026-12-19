<script setup lang="ts">
import { computed, toRef, useTemplateRef } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useContextView } from '../../composables/use-context-view'
import { useMessages } from '../../composables/use-i18n'
import type { Draft } from '../../stores/native-chat'
const props = defineProps<{ snapshot: NativeSnapshot; draft?: Pick<Draft, 'options'> | undefined }>()
defineEmits<{ open: [button: HTMLElement] }>()
const button = useTemplateRef('button')
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const { view, percent } = useContextView(
  toRef(() => props.snapshot),
  toRef(() => props.draft)
)
const level = computed(() => view.value.level)
const label = computed(() =>
  [
    t.value.usage,
    percent.value,
    t.value.measure.states[view.value.state],
    level.value && t.value.measure.hints[level.value]
  ]
    .filter(Boolean)
    .join(' · ')
)
</script>
<template>
  <button
    ref="button"
    type="button"
    class="button quiet context context-meter"
    :class="{ filling: level === 2, full: level === 3 }"
    :title="label"
    :aria-label="messages.nativeOptions.context"
    :aria-description="label"
    aria-expanded="false"
    @click="button && $emit('open', button)"
  >
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" :opacity="percent ? 0.3 : 0.65" :stroke-dasharray="percent ? undefined : '2 2'" />
      <circle
        v-if="view.fraction !== undefined"
        cx="8"
        cy="8"
        r="6.5"
        pathLength="100"
        :stroke-dasharray="Math.min(100, 100 * view.fraction) + ' 100'"
        transform="rotate(-90 8 8)"
      /></svg
    ><span class="percentage">{{ percent ?? '—' }}</span>
  </button>
</template>
<style scoped>
.percentage {
  font-variant-numeric: tabular-nums;
}
.filling svg {
  color: var(--amber);
}
.full svg {
  color: var(--red);
}
@container (max-width:335px) {
  .percentage {
    display: none;
  }
}
</style>
