<script setup lang="ts">
/** Die Spalten als `<option>` einer Auswahl im Abschnitt „Workflow › Board“; ohne Namen steht die ID. */
import type { WorkflowColumn } from '../../../../shared/workflow/model'

defineProps<{ columns: readonly WorkflowColumn[] }>()
</script>

<template>
  <option v-for="column in columns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
</template>
