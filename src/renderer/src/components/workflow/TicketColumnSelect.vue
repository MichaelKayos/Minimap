<script setup lang="ts">
/**
 * Das Feld „Spalte“ in den Feldern der Ticket-Details (`TicketFields`): die
 * Spalten, in die das Ticket darf. Wert, Sperre, Tooltip und `change` kommen
 * als Attribute auf das Feld; die Regeln für `.fields select` treffen es als Wurzel.
 */
import type { WorkflowColumn } from '../../../../shared/workflow/model'

defineProps<{ choices: readonly WorkflowColumn[] }>()
</script>

<template>
  <select>
    <option v-for="choice in choices" :key="choice.id" :value="choice.id">{{ choice.title }}</option>
  </select>
</template>
