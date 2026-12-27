<script setup lang="ts">
/**
 * Rückfragen über dem offenen Dialog der Umgebung, in ihrer Reihenfolge. Die Rückfragen der Erweiterungen
 * (`dialogs`, erweiterungen/08; die Worktrees: Zusammenführen, Aufräumen, Entfernen) stehen nach denen des Kerns,
 * vor der Frage beim Vorbereiten eines Worktrees.
 */
import { useDialogsStore } from '../../stores/dialogs'
import { useEditingStore } from '../../stores/editing'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import AskDialog from './AskDialog.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import WorktreePrepareHost from './WorktreePrepareHost.vue'

const dialogs = useDialogsStore()
const edits = useEditingStore()
const slots = usePluginSlotsStore()
</script>

<template>
  <ConfirmDialog
    v-if="dialogs.question"
    :key="dialogs.question.id"
    :question="dialogs.question"
    @answer="dialogs.answer"
  />
  <AskDialog v-if="edits.asking" :key="edits.asking.id" :ask="edits.asking" />
  <component :is="dialog" v-for="(dialog, index) in slots.dialogs" :key="`plugin-dialog-${index}`" />
  <WorktreePrepareHost />
</template>
