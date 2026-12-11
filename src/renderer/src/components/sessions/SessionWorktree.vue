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
    <button v-if="path" type="button" class="worktree-link" @click.stop="actions.openWorktree(path)">
      <WorktreeName :name="worktree.name" />
    </button>
    <WorktreeName v-else :name="worktree.name" />
    <span v-if="worktree.state" class="worktree-state">{{ worktree.state }}</span>
    <span v-if="worktree.branch" class="worktree-branch">{{ worktree.branch }}</span>
  </span>
</template>

<style scoped>
/* Wie der Ticket-Chip (TicketLink.vue): Rahmen, leise, beim Darüberfahren in der Akzentfarbe. */
.worktree-link {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  min-height: 20px;
  padding: 0 5px;
  font: inherit;
  font-size: var(--text-s);
  color: var(--muted);
  background: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  cursor: pointer;
}

.worktree-link:hover {
  color: var(--accent);
  border-color: var(--line-hover);
}

.worktree-link:focus-visible {
  outline-offset: 1px;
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
