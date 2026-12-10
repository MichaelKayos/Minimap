<script setup lang="ts">
import AppIcon from '../frame/AppIcon.vue'

/** Der Name eines Worktrees mit Zeichen, auf Kachel und Kopfzeile gleich (worktree-management/08). */
defineProps<{ name: string }>()
</script>

<template>
  <span class="worktree"><AppIcon name="branch" /><bdi class="worktree-name">{{ name }}</bdi></span>
</template>

<style scoped>
/* Inline mit `vertical-align`: So teilt das Zeichen die Grundlinie mit dem Text daneben. */
.worktree svg {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-inline-end: 4px;
  vertical-align: -1px;
}

.worktree-name {
  font-family: var(--mono);
}
</style>
