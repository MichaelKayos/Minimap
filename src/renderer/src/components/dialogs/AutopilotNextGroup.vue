<script setup lang="ts">
/**
 * „Als Nächstes“ im Reiter „Tickets“ des Autopiloten: die Auslöserspalte in der Folge des Wächters, danach die
 * Tickets, die gerade ein Workflow hält oder halten könnte, mit dem Grund als Wort (workflows/28).
 */
import { computed } from 'vue'
import type { TicketLabel, WorkflowHold } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'
import AutopilotTicketGroup from './AutopilotTicketGroup.vue'
import AutopilotTicketRow from './AutopilotTicketRow.vue'

const props = defineProps<{ column: string; next: readonly TicketLabel[]; held: readonly WorkflowHold[] }>()

const t = useMessages()
const count = computed(() => props.next.length + props.held.length)
</script>

<template>
  <AutopilotTicketGroup
    name="next"
    :title="t.autopilot.tickets.next(column)"
    :count="count"
    :rows="count"
    :empty="t.autopilot.columnEmpty(column)"
    scroll
  >
    <AutopilotTicketRow v-for="label in next" :key="label.path" :label="label" />
    <AutopilotTicketRow v-for="{ label, reason } in held" :key="label.path" :label="label">
      {{ t.autopilot.tickets.refused[reason] }}
    </AutopilotTicketRow>
  </AutopilotTicketGroup>
</template>
