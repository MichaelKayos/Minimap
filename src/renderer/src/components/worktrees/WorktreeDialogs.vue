<script setup lang="ts">
/**
 * Die Rückfragen der Verwaltung der Worktrees (worktree-management/10, 11, 17), Beitrag der Kern-Erweiterung
 * Worktrees zu den Dialogen der Umgebung (`dialogs`, erweiterungen/08): die Vorlage zum Zusammenführen, „Aufräumen“,
 * „Eintrag entfernen …“ und „Worktree entfernen …“, an ihrem alten Platz in `EnvironmentQuestions.vue`.
 */
import { defineAsyncComponent } from 'vue'
import { useWorktreeManagementStore } from '../../stores/worktree-management'
import { useWorktreesStore } from '../../stores/worktrees'
import WorktreeMergePicker from '../sessions/WorktreeMergePicker.vue'

// Die Rückfragen beim Aufräumen eines Worktrees gehören nicht zum ersten Bild.
const WorktreeCleanUpDialog = defineAsyncComponent(() => import('../dialogs/WorktreeCleanUpDialog.vue'))
const WorktreeRemoveEntriesDialog = defineAsyncComponent(() => import('../dialogs/WorktreeRemoveEntriesDialog.vue'))

const worktrees = useWorktreesStore()
const management = useWorktreeManagementStore()
</script>

<template>
  <WorktreeMergePicker v-if="worktrees.merging !== undefined" :key="worktrees.merging" :path="worktrees.merging" />
  <WorktreeCleanUpDialog
    v-if="management.cleaning"
    :key="management.cleaning"
    :path="management.cleaning"
    @close="management.closeCleanUp"
  />
  <WorktreeRemoveEntriesDialog v-if="management.removingEntries" @close="management.closeRemoveEntries" />
  <WorktreeCleanUpDialog
    v-if="management.removingWorktree"
    keeps-branch
    :key="management.removingWorktree"
    :path="management.removingWorktree"
    @close="management.closeRemoveWorktree"
  />
</template>
