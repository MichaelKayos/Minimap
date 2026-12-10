<script setup lang="ts">
/**
 * Die Fassung dieses Tickets stammt aus einem Worktree (worktree-management/12):
 * „im Worktree <Name>“ auf Karte und Zeile, der Name wie im Reiter in Mono. In
 * einer schmalen Spalte kürzt sich der Name; der Tooltip trägt ihn ganz.
 */
import { computed } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../frame/AppIcon.vue'

const props = defineProps<{ worktree: string }>()
const t = useMessages()
const name = computed(() => worktreeName(props.worktree))
</script>

<template>
  <span class="hint in-worktree" :title="t.workflow.board.inWorktreeLabel(name)"
    ><AppIcon name="branch" /><span class="in-worktree-word">{{ t.workflow.board.inWorktree }}</span>
    <bdi class="worktree-name">{{ name }}</bdi></span
  >
</template>

<style scoped>
/* Eine eigene Zeile unter Nummer und Angaben, wie im Clickdummy; zu lang, kürzt sich der Name. */
.in-worktree {
  display: inline-flex;
  flex: 1 1 100%;
  order: 3;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.in-worktree .ui-icon {
  flex-shrink: 0;
  width: 12px;
  height: 12px;
}

.in-worktree-word {
  flex-shrink: 0;
}

.worktree-name {
  min-width: 0;
  overflow: hidden;
  font-family: var(--mono);
  text-overflow: ellipsis;
}
</style>
