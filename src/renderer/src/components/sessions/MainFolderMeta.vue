<script setup lang="ts">
/**
 * Die Zeile unter „Hauptordner“ in seiner Ansicht (worktree-management/31, Q52):
 * sein Branch · „Basis von n Worktrees“ · „offene Änderungen“ oder „sauber“. Die
 * Änderungen stammen aus derselben Lesung wie der Abschnitt darunter
 * (WorktreeDetails.vue), die Worktrees aus der Liste des Reiters: kein eigener Git-Befehl.
 */
import { computed, onScopeDispose } from 'vue'
import { mainFolderWords } from '../../sessions/worktree-facts'
import { useGitBranchStore } from '../../stores/git-branch'
import { useWorktreeDetailsStore } from '../../stores/worktree-details'
import { useWorktreesStore } from '../../stores/worktrees'
import './worktree-meta.css'

const gitBranch = useGitBranchStore()
const details = useWorktreeDetailsStore()
const worktrees = useWorktreesStore()

const changes = computed(() => {
  const read = details.readOf(null)
  return read?.kind === 'read' ? read.details.uncommitted?.length : undefined
})
const words = computed(() => mainFolderWords(gitBranch.branch, worktrees.worktrees, changes.value))

// Der Branch kommt vom selben Beobachter wie in der Statusleiste.
onScopeDispose(gitBranch.watch())
</script>

<template>
  <p class="meta">
    <bdi v-if="gitBranch.branch" class="mono branch">{{ gitBranch.branch }}</bdi>
    <template v-for="(word, index) in words" :key="word">
      <span v-if="index || gitBranch.branch" class="separator" aria-hidden="true">·</span>
      <span class="state">{{ word }}</span>
    </template>
  </p>
</template>
