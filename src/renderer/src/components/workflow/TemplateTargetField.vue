<script setup lang="ts">
/**
 * Zielspalte einer Vorlage im Reiter „Vorlagen“: drei Zustände in einem Feld.
 * Ohne Wert gilt `sessionTarget` der Konfiguration; der Wert dafür kann keine
 * Spalten-ID sein (nur a-z, 0-9, - und _). Leer: Das Ticket bleibt in seiner
 * Spalte. Eine Spalte, die es nicht mehr gibt, steht als eigene Wahl da.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import ConfigColumnOptions from './ConfigColumnOptions.vue'
import { targetValue, unknownTargetOf, WORKFLOW_TARGET } from '../../workflow/template-tab'

const props = defineProps<{ target: string | undefined }>()
/** Der Wert des Felds; `WORKFLOW_TARGET` heißt „wie in der Konfiguration“ (`withTarget`). */
const emit = defineEmits<{ change: [value: string] }>()

const board = useWorkflowStateStore()
const t = useMessages()
const words = computed(() => t.value.workflow.templates.manage)

const columns = computed(() => {
  const config = board.config
  return config ? config.columns.filter(({ id }) => id !== config.mapping.resolved) : []
})
const workflowTarget = computed(() => {
  const config = board.config
  const column = config?.columns.find(({ id }) => id === config.sessionTarget)
  return words.value.targetWorkflow(column ? column.title || column.id : words.value.targetStays)
})
const unknownTarget = computed(() =>
  unknownTargetOf(
    props,
    columns.value.map(({ id }) => id)
  )
)
const value = computed(() => targetValue(props))
</script>

<template>
  <label class="field">
    <span class="caption">{{ words.target }}</span>
    <select :value="value" @change="emit('change', ($event.target as HTMLSelectElement).value)">
      <option :value="WORKFLOW_TARGET">{{ workflowTarget }}</option>
      <option value="">{{ words.targetStays }}</option>
      <ConfigColumnOptions :columns="columns" />
      <option v-if="unknownTarget" :value="unknownTarget">{{ words.targetUnknown(unknownTarget) }}</option>
    </select>
  </label>
</template>
