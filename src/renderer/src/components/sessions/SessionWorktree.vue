<script setup lang="ts">
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import WorktreeName from './WorktreeName.vue'

/**
 * Der Worktree in der Kopfzeile einer Session: Name, Zustand als Wort und Branch (worktree-management/08, Q11).
 * Vorgelesen nennt WorktreeName.vue das Wort „Worktree“; Zustand und Branch sprechen für sich.
 * Mit `path`, einem bekannten Worktree, ist der Name ein Weg zu seiner Ansicht,
 * gestaltet wie der Ticket-Chip daneben (worktree-management/22).
 */
defineProps<{ worktree: { name: string; state: string; branch: string }; path?: string | undefined }>()

const actions = useSidebarActions()
</script>

<template>
  <span class="session-worktree" :class="{ stateless: !worktree.state }">
    <!-- `.stop`: Die Kopfzeile ist der Griff des Feldes. -->
    <span class="worktree-main">
      <button v-if="path" type="button" class="chip-button worktree-link" @click.stop="actions.openWorktree(path)">
        <WorktreeName :name="worktree.name" />
      </button>
      <WorktreeName v-else :name="worktree.name" />
      <span v-if="worktree.state" class="worktree-state">{{ worktree.state }}</span>
    </span>
    <span v-if="worktree.branch" class="worktree-branch">{{ worktree.branch }}</span>
  </span>
</template>

<style scoped>
/*
 * Name, Zustand und Branch kürzen je für sich, Branch und Name zuerst; von jedem bleibt ein
 * lesbarer Anfang. Wo auch der nicht mehr passt, blendet die Kopfzeile den Branch aus.
 */
.session-worktree {
  display: inline-flex;
  align-items: center;
}

.worktree-main {
  display: inline-flex;
  flex: 0 1 auto;
  align-items: center;
  min-width: 0;
}

.worktree-link,
.worktree-main > :deep(.worktree) {
  flex: 0 3 auto;
  min-width: 6.5em;
  overflow: hidden;
}

.session-worktree :deep(.worktree) {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.worktree-state {
  flex: 0 1 auto;
  min-width: 4em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.worktree-branch {
  flex: 0 6 auto;
  min-width: 6em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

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
