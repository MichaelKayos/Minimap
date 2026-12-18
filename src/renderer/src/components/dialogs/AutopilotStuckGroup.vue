<script setup lang="ts">
/**
 * „Hängengeblieben“ im Reiter „Tickets“ (always-on-agents/08, Q33, Q37): die
 * hängengebliebenen Tickets, darunter rot „Worktree fehlt“ ohne Knopf
 * (aufräumen im Reiter „Worktrees“); beide zählen mit. Welche Ausgaben
 * aufgeklappt sind (`expanded`, je Ticket), hält der Reiter.
 */
import type { StuckRow, TicketLabel } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'
import AutopilotStuckRow from './AutopilotStuckRow.vue'
import AutopilotTicketGroup from './AutopilotTicketGroup.vue'
import AutopilotTicketRow from './AutopilotTicketRow.vue'

defineProps<{ stuck: readonly StuckRow[]; missing: readonly TicketLabel[]; expanded: readonly string[] }>()
const emit = defineEmits<{ toggle: [path: string] }>()

const t = useMessages()
</script>

<template>
  <AutopilotTicketGroup
    name="stuck"
    :title="t.autopilot.tickets.stuck"
    :count="stuck.length + missing.length"
    :rows="stuck.length + missing.length"
  >
    <AutopilotStuckRow
      v-for="row in stuck"
      :key="row.label.path"
      :row="row"
      :expanded="expanded.includes(row.label.path)"
      @toggle="emit('toggle', row.label.path)"
    />
    <AutopilotTicketRow v-for="label in missing" :key="label.path" :label="label" stacked>
      <span class="status status-failed"
        ><span class="status-dot" aria-hidden="true"></span
        ><span class="status-word">{{ t.autopilot.tickets.worktreeMissing }}</span></span
      >
    </AutopilotTicketRow>
  </AutopilotTicketGroup>
</template>
