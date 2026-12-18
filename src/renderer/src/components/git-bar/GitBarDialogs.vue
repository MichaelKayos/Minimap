<script setup lang="ts">
/**
 * Die modalen Dialoge der Git-Leiste (Remote-Auswahl, Diverged-Rückfrage, Neuer Branch).
 */
import type { WorkingState } from '../../../../shared/git/working-changes'
import { useGitBranchesStore } from '../../stores/git-branches'
import { useGitConflictsStore } from '../../stores/git-conflicts'
import { useGitSyncStore } from '../../stores/git-sync'
import GitDivergedDialog from './GitDivergedDialog.vue'
import GitNewBranchDialog from './GitNewBranchDialog.vue'
import GitRemoteDialog from './GitRemoteDialog.vue'

defineProps<{ state: WorkingState | undefined }>()

const branches = useGitBranchesStore()
const conflicts = useGitConflictsStore()
const sync = useGitSyncStore()
</script>

<template>
  <GitRemoteDialog v-if="sync.remotePicker" :picker="sync.remotePicker" />
  <GitDivergedDialog v-if="conflicts.diverged" :prompt="conflicts.diverged" />
  <GitNewBranchDialog v-if="state && branches.newBranchOpen" :state="state" />
</template>
