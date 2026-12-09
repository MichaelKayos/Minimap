<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import type { DialogPreset } from '../../shell/dialog-preset'
import AppIcon from '../frame/AppIcon.vue'

/** Im Dialog „Neue Session“ aus einem Ticket: was die Session tut, welches Ticket, und ob es schon eine hat. */
defineProps<{ ticket: NonNullable<DialogPreset['ticket']> }>()

const t = useMessages()
</script>

<template>
  <div class="ticket-preset">
    <p v-if="ticket.phase" class="phase-explain">{{ ticket.phase.explain }}</p>
    <p class="ticket-path">
      <AppIcon name="file" /> <span>{{ t.workflow.start.preset(ticket.label) }} · <code>{{ ticket.path }}</code></span>
    </p>
    <p v-if="ticket.alreadyLinked" class="linked-notice">{{ t.workflow.start.alreadyLinked }}</p>
  </div>
</template>

<style scoped>
.ticket-preset p {
  margin: 0;
  overflow-wrap: anywhere;
}

.ticket-preset {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.phase-explain {
  color: var(--text);
}

.ticket-path {
  display: flex;
  align-items: baseline;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-s);
}

.ticket-path :deep(svg) {
  flex: none;
  align-self: center;
}

.ticket-path code {
  font-family: var(--mono);
}

/* Ein Hinweis, kein Status: Amber gehört „braucht dich“. */
.linked-notice {
  color: var(--text);
}
</style>
