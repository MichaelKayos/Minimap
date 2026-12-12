<script setup lang="ts">
/**
 * Der Ort des Dialogs „Vorbereiten“ (worktree-management/20) in
 * EnvironmentDialogs.vue: Er erscheint, solange der Store vorbereitet. Selten
 * und nie im ersten Bild, darum lädt er erst dann.
 */
import { defineAsyncComponent } from 'vue'
import { useWorktreePreparationStore } from '../../stores/worktree-preparation'

const WorktreePrepareDialog = defineAsyncComponent(() => import('./WorktreePrepareDialog.vue'))
const store = useWorktreePreparationStore()
</script>

<template>
  <WorktreePrepareDialog v-if="store.preparing" :key="store.preparing.path" :preparing="store.preparing" />
</template>
