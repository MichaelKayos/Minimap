<script setup lang="ts">
/** Gleicht das Backlog sofort ab, erst mit Git, dann mit der Plattform. */
import { RefreshCw } from '@lucide/vue'
import { usePrMessages } from '../../../composables/use-pr-messages'
import { useConnection } from '../../composables/use-connection'

defineProps<{ syncing: boolean }>()
const { online } = useConnection()
const messages = usePrMessages()
</script>

<template>
  <button
    type="button"
    class="icon-button"
    :aria-label="messages.pullRequests.sync(undefined)"
    :aria-busy="syncing"
    :disabled="syncing || !online"
  >
    <RefreshCw :size="18" :class="{ turning: syncing }" aria-hidden="true" />
  </button>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .turning {
    animation: turn 1s linear infinite;
  }
}

@keyframes turn {
  to {
    transform: rotate(360deg);
  }
}
</style>
