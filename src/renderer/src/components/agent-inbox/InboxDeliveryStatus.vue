<script setup lang="ts">
import { computed } from 'vue'
import type { DeliveryStatus } from '../../../../shared/agent-inbox/delivery'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  status: DeliveryStatus
  stuck?: boolean | undefined
  /** Statt des üblichen Worts für diesen Stand. */
  word?: string | undefined
}>()
const t = useMessages()
const tones: Record<DeliveryStatus, 'blue' | 'amber' | 'red' | 'neutral' | 'green'> = {
  queued: 'neutral',
  awaiting_approval: 'amber',
  running: 'blue',
  completed: 'green',
  failed: 'red',
  uncertain: 'amber',
  blocked: 'neutral',
  canceled: 'neutral'
}
const tone = computed(() => (props.stuck ? 'amber' : tones[props.status]))
const shown = computed(
  () => props.word ?? (props.stuck ? t.value.inbox.delivery.stuck : t.value.inbox.delivery.status[props.status])
)
</script>

<template>
  <span class="delivery-status" :data-tone="tone">
    <span class="mark" :class="{ solid: tone !== 'neutral' }" aria-hidden="true"></span>{{ shown }}
  </span>
</template>

<style scoped>
.delivery-status {
  color: var(--muted);
  font-weight: 600;
}

.mark {
  display: inline-block;
  box-sizing: border-box;
  width: 7px;
  height: 7px;
  margin-inline-end: 4px;
  border: 1px solid currentColor;
  border-radius: var(--radius-round);
}

.solid {
  background: currentColor;
}

[data-tone='blue'] {
  color: var(--blue);
}

[data-tone='amber'] {
  color: var(--amber);
}

[data-tone='red'] {
  color: var(--red);
}
[data-tone='green'] {
  color: var(--green);
}
</style>
