<script setup lang="ts">
/** Die Spalten als `<option>` einer Auswahl in „Workflow konfigurieren“; ohne Namen steht die ID. */
import type { WorkflowColumn } from '../../../../shared/workflow/model'

defineProps<{ columns: readonly WorkflowColumn[] }>()
</script>

<template>
  <option v-for="column in columns" :key="column.id" :value="column.id">{{ column.title || column.id }}</option>
</template>
