<script setup lang="ts">
/** Der Typ eines neuen Tickets; Bugs entstehen über „Neuer Bug“ mit ihren eigenen Feldern. */
import { ticketTypes } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'

defineProps<{ describedBy?: string }>()
defineSlots<{ default?(): unknown }>()
const type = defineModel<string>({ required: true })
const board = useWorkflowStateStore()
const t = useMessages()
const types = ticketTypes.filter((value) => value !== 'bug')
</script>

<template>
  <label class="field">
    <span class="caption">{{ t.workflow.newTicket.type }}</span>
    <select v-model="type" :aria-describedby="describedBy">
      <option v-for="value in types" :key="value" :value="value">{{ board.typeName(value) }}</option>
    </select>
    <slot />
  </label>
</template>
