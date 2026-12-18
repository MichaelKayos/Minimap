<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { contextPercent } from '../../util/format'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ usage: NativeSnapshot['contextUsage'] }>()
defineEmits<{ open: [button: HTMLElement] }>()
const button = useTemplateRef('button')
const messages = useMessages()
const percent = computed(() => contextPercent(props.usage))
const label = computed(
  () => messages.value.nativeOptions.usage + ' · ' + (percent.value ?? messages.value.nativeOptions.noUsage)
)
</script>
<template>
  <button
    ref="button"
    type="button"
    class="button quiet context context-meter"
    :title="label"
    :aria-label="messages.nativeOptions.context"
    :aria-description="label"
    aria-expanded="false"
    @click="button && $emit('open', button)"
  >
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" :opacity="usage ? 0.3 : 0.65" :stroke-dasharray="usage ? undefined : '2 2'" />
      <circle
        v-if="usage"
        cx="8"
        cy="8"
        r="6.5"
        pathLength="100"
        :stroke-dasharray="Math.min(100, (100 * usage.used) / usage.limit) + ' 100'"
        transform="rotate(-90 8 8)"
      /></svg
    ><span class="percentage">{{ percent ?? '—' }}</span>
  </button>
</template>
<style scoped>
.percentage {
  font-variant-numeric: tabular-nums;
}
@container (max-width:335px) {
  .percentage {
    display: none;
  }
}
</style>
