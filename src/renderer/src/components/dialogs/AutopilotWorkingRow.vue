<script setup lang="ts">
/**
 * Eine Zeile unter „In Arbeit“ im Reiter „Tickets“ (always-on-agents/08, Q33):
 * Punkt und Wort im Ton der Session, *startet* ohne Farbe, keine Zeit, nur
 * „gerade“ für ein frisch abgeholtes Ticket (Q45), Worktree und „Öffnen“,
 * sobald es eine Session gibt.
 */
import { computed } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import type { Session } from '../../../../shared/session'
import type { WorkingRow } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'
import { statusClass } from '../../sessions/status'
import AppIcon from '../ui/AppIcon.vue'
import AutopilotTicketRow from './AutopilotTicketRow.vue'

const props = defineProps<{ row: WorkingRow }>()
const emit = defineEmits<{ open: [session: Session] }>()

const t = useMessages()

const status = computed(() => {
  const { status: now } = props.row
  if (now === 'unknown') return { tone: statusClass(undefined), word: t.value.autopilot.tickets.refused.unknown }
  // Wartet auf die Entscheidung des Nutzers (Q94): im Ton von *braucht dich*, mit eigenem Wort.
  if (now === 'deciding') return { tone: statusClass('needs-you'), word: t.value.status.autopilotRun.deciding }
  return now === 'starting'
    ? { tone: statusClass(undefined), word: t.value.autopilot.tickets.starting }
    : { tone: statusClass(now), word: t.value.status.session[now] }
})
</script>

<template>
  <AutopilotTicketRow :label="row.label" :stacked="!!row.assigned">
    <span v-if="row.assigned">{{ t.autopilot.tickets.assigned }}</span>
    <span class="status" :class="status.tone"
      ><span class="status-dot" aria-hidden="true"></span><span class="status-word">{{ status.word }}</span></span
    >
    <span v-if="row.fresh" class="fresh">{{ t.autopilot.tickets.fresh }}</span>
    <span v-if="row.worktree" class="worktree"
      ><AppIcon name="branch" /><span class="worktree-name">{{ worktreeName(row.worktree) }}</span></span
    >
    <button v-if="row.session" type="button" class="button open small" @click="emit('open', row.session)">
      {{ t.autopilot.tickets.open }}
    </button>
  </AutopilotTicketRow>
</template>
