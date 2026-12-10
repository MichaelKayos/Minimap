<script setup lang="ts">
/**
 * Der Dialog zu Epics, der gerade offen ist (`workflowDialogs.epicDialog`, workflow-board/50):
 * anlegen, eintragen, bearbeiten, löschen, Features zuordnen und das Epic eines
 * Features wählen. Ein Wechsel von „Bearbeiten“ zu „Löschen“ ersetzt den Dialog.
 */
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import AssignFeaturesDialog from './AssignFeaturesDialog.vue'
import EpicDeleteDialog from './EpicDeleteDialog.vue'
import EpicFormDialog from './EpicFormDialog.vue'
import EpicPickerDialog from './EpicPickerDialog.vue'

const workflowDialogs = useWorkflowDialogsStore()

function close(): void {
  workflowDialogs.epicDialog = undefined
}
</script>

<template>
  <template v-if="workflowDialogs.epicDialog">
    <EpicFormDialog v-if="workflowDialogs.epicDialog.kind === 'new'" key="new" mode="new" @close="close" />
    <EpicFormDialog
      v-else-if="workflowDialogs.epicDialog.kind === 'register' || workflowDialogs.epicDialog.kind === 'edit'"
      :key="`${workflowDialogs.epicDialog.kind}-${workflowDialogs.epicDialog.id}`"
      :mode="workflowDialogs.epicDialog.kind"
      :epic-id="workflowDialogs.epicDialog.id"
      @close="close"
    />
    <EpicDeleteDialog
      v-else-if="workflowDialogs.epicDialog.kind === 'delete'"
      :key="`delete-${workflowDialogs.epicDialog.id}`"
      :epic-id="workflowDialogs.epicDialog.id"
      @close="close"
    />
    <AssignFeaturesDialog
      v-else-if="workflowDialogs.epicDialog.kind === 'assign'"
      :key="`assign-${workflowDialogs.epicDialog.id}`"
      :epic-id="workflowDialogs.epicDialog.id"
      @close="close"
    />
    <EpicPickerDialog
      v-else-if="workflowDialogs.epicDialog.kind === 'pick'"
      :key="`pick-${workflowDialogs.epicDialog.feature}`"
      :feature-id="workflowDialogs.epicDialog.feature"
      @close="close"
    />
  </template>
</template>
