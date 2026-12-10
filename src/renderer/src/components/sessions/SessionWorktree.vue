<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import WorktreeName from './WorktreeName.vue'

/** Der Worktree in der Kopfzeile einer Session: Name, Zustand als Wort und Branch (worktree-management/08, Q11). */
defineProps<{ worktree: { name: string; state: string; branch: string } }>()

const t = useMessages()
</script>

<template>
  <span class="session-worktree" :class="{ stateless: !worktree.state }">
    <WorktreeName :name="worktree.name" :title="t.environment.worktree.label" />
    <span v-if="worktree.state" class="worktree-state" :title="t.environment.worktree.state">{{ worktree.state }}</span>
    <span v-if="worktree.branch" class="worktree-branch" :title="t.environment.worktree.branch">{{
      worktree.branch
    }}</span>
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
