<script setup lang="ts">
/**
 * Eine verknüpfte Session in den Feldern der Ticket-Details (`TicketFields`):
 * ein Knopf, der sie öffnet, nur ihr Name, wenn sie hier nicht zu öffnen ist,
 * oder ihre ID, wenn es sie nicht mehr gibt; daneben ihr Zustand.
 */
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { statusClass, statusHint, sessionStatusWord, titleOf } from '../../sessions/status'
import { useTerminalsStore } from '../../stores/terminals'
import { canOpen } from '../../sessions/session-facts'
import AppIcon from '../frame/AppIcon.vue'

const props = defineProps<{ id: string; session?: Session | undefined }>()
const terminals = useTerminalsStore()
const t = useMessages()

const openable = computed(() => !!props.session && canOpen(props.session))
const state = computed(() => {
  const status = props.session?.status
  return status && { className: statusClass(status), hint: statusHint(status), word: sessionStatusWord(status) }
})
function open(): void {
  if (props.session) void terminals.openSession(props.session)
}
</script>

<template>
  <li>
    <button v-if="openable" type="button" class="text-button session" @click="open">
      <AppIcon name="terminal" /> <span>{{ titleOf(session) }}</span>
    </button>
    <span v-else-if="session" class="session muted" :title="t.workflow.ticket.sessionUnknownLocation">
      <AppIcon name="terminal" /> <span>{{ titleOf(session) }}</span>
    </span>
    <span v-else class="muted">{{ t.workflow.ticket.unknownSession(id) }}</span>
    <span v-if="state" class="session-state" :class="state.className" :title="state.hint">
      <span class="status-dot"></span> {{ state.word }}
    </span>
  </li>
</template>

<style scoped>
.muted {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.session {
  display: inline-flex;
  flex: 1;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.session .ui-icon {
  margin-top: 2px;
  color: var(--muted);
}

.session-state {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  min-height: 22px;
  box-sizing: border-box;
  padding: 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

.session-state .status-dot {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-round);
  background: var(--status-color, var(--muted));
}
</style>
