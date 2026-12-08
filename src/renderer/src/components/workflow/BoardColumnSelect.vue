<script setup lang="ts">
/** In der Liste: die Spalte eines Tickets als Auswahl, nur mit den erlaubten Zielen. */
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'

const props = defineProps<{ ticket: Ticket; column: string }>()
const workflow = useWorkflowStore()
const t = useMessages()

const choices = computed(() => {
  const config = workflow.config
  if (!config) return []
  return config.columns.filter(({ id }) => id === props.column || !workflow.moveRefusalOf(props.ticket, id))
})

async function move(event: Event): Promise<void> {
  const select = event.target as HTMLSelectElement
  const moved = await workflow.moveTicket(props.ticket.path, select.value)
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
