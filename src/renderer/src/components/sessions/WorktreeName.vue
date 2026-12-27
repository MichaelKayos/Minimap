<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'

/**
 * Der Name eines Worktrees mit Zeichen, auf Kachel und in der Fußzeile gleich
 * (worktree-management/08). Vorgelesen als „Worktree board-12“: Das Zeichen sagt es nur dem Auge.
 */
defineProps<{ name: string }>()

const t = useMessages()
</script>

<template>
  <span class="worktree"
    ><span class="visually-hidden">{{ t.environment.worktree.label }} </span><AppIcon name="branch" /><bdi
      class="worktree-name"
      >{{ name }}</bdi
    ></span
  >
</template>

<style scoped>
/* Bezug für das verborgene Wort: Absolut gesetzt verlängerte es sonst die Seite. */
.worktree {
  position: relative;
}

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
