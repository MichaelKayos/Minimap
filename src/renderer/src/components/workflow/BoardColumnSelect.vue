<script setup lang="ts">
/** In der Liste: die Spalte eines Tickets als Auswahl, nur mit den erlaubten Zielen. */
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import { columnChoices } from '../../workflow/board-view'

const props = defineProps<{ ticket: Ticket; column: string }>()
const board = useWorkflowStateStore()
const writes = useWorkflowWritesStore()
const t = useMessages()

const choices = computed(() =>
  board.config ? columnChoices(board.config, props.column, (column) => board.moveRefusalOf(props.ticket, column)) : []
)

async function move(event: Event): Promise<void> {
  const select = event.target as HTMLSelectElement
  const moved = await writes.moveTicket(props.ticket.path, select.value)
  if (!moved) select.value = props.column
}
</script>

<template>
  <select
    class="column-select"
    :value="column"
    :aria-label="t.workflow.board.listMove(`#${ticket.number}`)"
    @change="move"
  >
    <option v-for="choice in choices" :key="choice.id" :value="choice.id">{{ choice.title }}</option>
  </select>
</template>
