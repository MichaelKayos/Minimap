<script setup lang="ts">
/**
 * Der Hauptordner oben im Reiter „Worktrees“ (worktree-management/09, Q29): eine
 * schmale Zeile mit Branch und Zahl der Sessions, ohne Menü. Fokus und Tasten
 * führt WorktreeList.vue.
 */
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { useGitBranchStore } from '../../stores/git-branch'
import AppIcon from '../ui/AppIcon.vue'

defineProps<{ sessions: Session[]; active: boolean; current: boolean }>()
const emit = defineEmits<{ open: [] }>()

const t = useMessages()
const gitBranch = useGitBranchStore()
</script>

<template>
  <ul class="main-list" role="none">
    <li
      role="treeitem"
      aria-level="1"
      class="main-row side-row"
      :class="{ current }"
      :tabindex="active ? 0 : -1"
      :aria-label="t.sidebar.worktreeList.mainLabel(gitBranch.branch ?? '', sessions.length)"
      :aria-current="current ? 'page' : undefined"
      data-worktree-item
      @click="emit('open')"
    >
      <AppIcon name="folder" class="small" />
      <span class="main-name">{{ t.sidebar.worktreeList.mainFolder }}</span>
      <bdi class="main-branch" :title="gitBranch.branch ?? undefined">{{ gitBranch.branch }}</bdi>
      <span class="count" aria-hidden="true">{{ sessions.length }}</span>
    </li>
  </ul>
</template>

<style scoped>
.main-list {
  margin: 0 0 6px;
  padding: 0 8px;
  list-style: none;
}

.main-row {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 30px;
  padding: 0 8px;
  color: var(--text);
  border-radius: var(--radius-s);
  font-size: var(--text-m);
  white-space: nowrap;
  cursor: pointer;
}

.main-row svg {
  flex: none;
  color: var(--hidden);
}

.main-name {
  flex: none;
  font-weight: 600;
}

.main-branch {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--hidden);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.count {
  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
</style>
