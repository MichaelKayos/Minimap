<script setup lang="ts">
/** Rückfragen über dem offenen Dialog der Umgebung, in ihrer Reihenfolge. */
import { defineAsyncComponent } from 'vue'
import { useDialogsStore } from '../../stores/dialogs'
import { useEditingStore } from '../../stores/editing'
import { useWorktreesStore } from '../../stores/worktrees'
import WorktreeMergePicker from '../sessions/WorktreeMergePicker.vue'
import AskDialog from './AskDialog.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import WorktreeBusyDialog from './WorktreeBusyDialog.vue'
import WorktreePrepareHost from './WorktreePrepareHost.vue'

// Die Rückfragen beim Aufräumen eines Worktrees gehören nicht zum ersten Bild.
const WorktreeCleanUpDialog = defineAsyncComponent(() => import('./WorktreeCleanUpDialog.vue'))
const WorktreeRemoveEntriesDialog = defineAsyncComponent(() => import('./WorktreeRemoveEntriesDialog.vue'))

const dialogs = useDialogsStore()
const edits = useEditingStore()
const worktrees = useWorktreesStore()
</script>

<template>
  <WorktreeMergePicker v-if="worktrees.merging !== undefined" :key="worktrees.merging" :path="worktrees.merging" />
  <WorktreeBusyDialog v-if="worktrees.busyQuestion" :question="worktrees.busyQuestion" />
  <ConfirmDialog
    v-if="dialogs.question"
    :key="dialogs.question.id"
    :question="dialogs.question"
    @answer="dialogs.answer"
  />
  <AskDialog v-if="edits.asking" :key="edits.asking.id" :ask="edits.asking" />
  <WorktreeCleanUpDialog
    v-if="worktrees.cleaning"
    :key="worktrees.cleaning"
    :path="worktrees.cleaning"
    @close="worktrees.closeCleanUp"
  />
  <WorktreeRemoveEntriesDialog v-if="worktrees.removingEntries" @close="worktrees.closeRemoveEntries" />
  <WorktreePrepareHost />
  <WorktreeCleanUpDialog
    v-if="worktrees.removingWorktree"
    keeps-branch
    :key="worktrees.removingWorktree"
    :path="worktrees.removingWorktree"
    @close="worktrees.closeRemoveWorktree"
  />
</template>
