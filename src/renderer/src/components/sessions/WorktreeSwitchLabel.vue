<script setup lang="ts">
/**
 * Was im Schalter „Worktree“ steht (WorktreeSwitch.vue, Knopf und Kästchen):
 * ⑂, der Name des gewählten Worktrees mit seinem Zustand wie im Reiter
 * („07-slug · 2 Commits voraus“, worktree-management/20), sonst das Wort.
 */
import AppIcon from '../ui/AppIcon.vue'

defineProps<{
  /** Der Name eines gewählten vorhandenen Worktrees. */
  name?: string | undefined
  /** Sein Zustand als Wort; leer, solange er unbekannt ist. */
  state: string
  /** Ohne Namen: „Worktree“ oder warum es nicht geht. */
  word: string
}>()
</script>

<template>
  <AppIcon name="branch" class="switch-icon" />
  <template v-if="name">
    <span class="switch-name truncate">{{ name }}</span>
    <span v-if="state" class="switch-state">· {{ state }}</span>
  </template>
  <template v-else>{{ word }}</template>
</template>

<style scoped>
.switch-icon {
  flex: none;
  width: 13px;
  height: 13px;
}

/* Der Name in Mono wie im Reiter „Worktrees“; lange Namen gekürzt, der volle im zugänglichen Namen. */
.switch-name {
  max-width: 190px;
  font-family: var(--mono);
}

/* Der Zustand neben dem Namen, ungekürzt und ruhig. */
.switch-state {
  flex: none;
  color: var(--muted);
}
</style>
