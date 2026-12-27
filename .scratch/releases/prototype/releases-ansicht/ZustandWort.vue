<script setup lang="ts">
/** Der Zustand eines Tickets als Wort; nur „braucht dich“ und „läuft“ tragen eine Statusfarbe mit Punkt. */
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import type { TicketState } from './daten'
import { useDraft } from './kontext'

defineProps<{ state: TicketState }>()
const { t } = useDraft()
</script>

<template>
  <span v-if="state === 'needs-you' || state === 'running'" class="status-label" :class="`status-${state}`">
    <span class="status-dot" aria-hidden="true"></span>
    <span class="status-word">{{ t.ticketState[state] }}</span>
  </span>
  <span v-else class="plain" :class="state">
    <AppIcon v-if="state === 'blocked'" name="lock" />
    <AppIcon v-else-if="state === 'done'" name="check" />
    {{ t.ticketState[state] }}
  </span>
</template>

<style scoped>
.plain {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
  white-space: nowrap;
}

.plain.blocked {
  color: var(--text);
}

.plain .ui-icon {
  width: 12px;
  height: 12px;
}
</style>
