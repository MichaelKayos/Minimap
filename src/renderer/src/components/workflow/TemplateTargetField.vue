<script setup lang="ts">
/**
 * Zielspalte einer Vorlage im Reiter „Vorlagen“: drei Zustände in einem Feld.
 * Ohne Wert gilt `sessionTarget` der Konfiguration; der Wert dafür kann keine
 * Spalten-ID sein (nur a-z, 0-9, - und _). Leer: Das Ticket bleibt in seiner
 * Spalte. Eine Spalte, die es nicht mehr gibt, steht als eigene Wahl da.
 */
import { computed } from 'vue'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import ConfigColumnOptions from './ConfigColumnOptions.vue'

const props = defineProps<{ target: string | undefined }>()
/** `undefined`: wie in der Konfiguration. */
const emit = defineEmits<{ change: [target: string | undefined] }>()

const workflow = useWorkflowStore()
const t = useMessages()
const words = computed(() => t.value.workflow.templates.manage)

const WORKFLOW_TARGET = '*workflow'
const columns = computed(() => {
  const config = workflow.config
  return config ? config.columns.filter(({ id }) => id !== config.mapping.resolved) : []
})
const workflowTarget = computed(() => {
  const config = workflow.config
  const column = config?.columns.find(({ id }) => id === config.sessionTarget)
  return words.value.targetWorkflow(column ? column.title || column.id : words.value.targetStays)
})
const unknownTarget = computed(() => {
  const target = props.target
  return target && !columns.value.some(({ id }) => id === target) ? target : undefined
})
const value = computed(() => props.target ?? WORKFLOW_TARGET)

function change(next: string): void {
  emit('change', next === WORKFLOW_TARGET ? undefined : next)
}
</script>

<template>
  <label class="field">
    <span class="caption">{{ words.target }}</span>
    <select :value="value" @change="change(($event.target as HTMLSelectElement).value)">
      <option :value="WORKFLOW_TARGET">{{ workflowTarget }}</option>
      <option value="">{{ words.targetStays }}</option>
      <ConfigColumnOptions :columns="columns" />
      <option v-if="unknownTarget" :value="unknownTarget">{{ words.targetUnknown(unknownTarget) }}</option>
    </select>
  </label>
</template>
