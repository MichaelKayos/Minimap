<script setup lang="ts">
/**
 * Der Dialog zu Epics, der gerade offen ist (`workflow.epicDialog`, workflow-board/50):
 * anlegen, eintragen, bearbeiten, löschen, Features zuordnen und das Epic eines
 * Features wählen. Ein Wechsel von „Bearbeiten“ zu „Löschen“ ersetzt den Dialog.
 */
import { useWorkflowStore } from '../../stores/workflow'
import AssignFeaturesDialog from './AssignFeaturesDialog.vue'
import EpicDeleteDialog from './EpicDeleteDialog.vue'
import EpicFormDialog from './EpicFormDialog.vue'
import EpicPickerDialog from './EpicPickerDialog.vue'

const workflow = useWorkflowStore()

function close(): void {
  workflow.epicDialog = undefined
}
</script>

<template>
  <template v-if="workflow.epicDialog">
    <EpicFormDialog v-if="workflow.epicDialog.kind === 'new'" key="new" mode="new" @close="close" />
    <EpicFormDialog
      v-else-if="workflow.epicDialog.kind === 'register' || workflow.epicDialog.kind === 'edit'"
      :key="`${workflow.epicDialog.kind}-${workflow.epicDialog.id}`"
      :mode="workflow.epicDialog.kind"
      :epic-id="workflow.epicDialog.id"
      @close="close"
    />
    <EpicDeleteDialog
      v-else-if="workflow.epicDialog.kind === 'delete'"
      :key="`delete-${workflow.epicDialog.id}`"
      :epic-id="workflow.epicDialog.id"
      @close="close"
    />
    <AssignFeaturesDialog
      v-else-if="workflow.epicDialog.kind === 'assign'"
      :key="`assign-${workflow.epicDialog.id}`"
      :epic-id="workflow.epicDialog.id"
      @close="close"
    />
    <EpicPickerDialog
      v-else-if="workflow.epicDialog.kind === 'pick'"
      :key="`pick-${workflow.epicDialog.feature}`"
      :feature-id="workflow.epicDialog.feature"
      @close="close"
    />
  </template>
</template>
