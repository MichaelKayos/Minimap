<script setup lang="ts">
import WorktreeName from './WorktreeName.vue'

/**
 * Der Worktree in der Kopfzeile einer Session: Name, Zustand als Wort und Branch (worktree-management/08, Q11).
 * Vorgelesen nennt WorktreeName.vue das Wort „Worktree“; Zustand und Branch sprechen für sich.
 */
defineProps<{ worktree: { name: string; state: string; branch: string } }>()
</script>

<template>
  <span class="session-worktree" :class="{ stateless: !worktree.state }">
    <WorktreeName :name="worktree.name" />
    <span v-if="worktree.state" class="worktree-state">{{ worktree.state }}</span>
    <span v-if="worktree.branch" class="worktree-branch">{{ worktree.branch }}</span>
  </span>
</template>

<style scoped>
.worktree-state::before,
.worktree-branch::before {
  margin-inline: 6px;
  color: var(--muted);
  font-weight: 400;
  content: '·';
}

/* Der Zustand ist das Wort, auf das es ankommt. */
.worktree-state {
  color: var(--text);
  font-weight: 600;
}

.worktree-branch {
  font-family: var(--mono);
}
</style>
