<script setup lang="ts">
/** Der Zustand eines Tickets als Wort, ohne Aktionen; nur „braucht dich“ und „läuft“ tragen eine Statusfarbe mit Punkt. */
import type { TicketWord } from '../../../workflow/releases-view'
import AppIcon from '../../ui/AppIcon.vue'

defineProps<{ state: TicketWord }>()
</script>

<template>
  <span v-if="state.session" class="status-label" :class="`status-${state.session}`">
    <span class="status-dot" aria-hidden="true"></span>
    <span class="status-word">{{ state.word }}</span>
  </span>
  <span v-else class="plain"><AppIcon v-if="state.icon" :name="state.icon" />{{ state.word }}</span>
</template>

<style scoped>
.status-label {
  font-size: var(--text-s);
}

.plain {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.plain .ui-icon {
  width: 12px;
  height: 12px;
}
</style>
