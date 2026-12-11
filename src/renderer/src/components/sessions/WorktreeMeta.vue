<script setup lang="ts">
/**
 * Die Zeile unter dem Namen in der Ansicht eines Worktrees (WorktreeTop.vue, Q28):
 * Zustand · Besitzer · `Branch ← Basis`. Beim Hauptordner (Q29) nur der Branch.
 * Der Zustand wie im Reiter, mit erledigtem Ticket (worktree-management/24).
 */
import { computed } from 'vue'
import type { WorktreeView } from '../../../../shared/git/worktrees'
import { useMessages } from '../../composables/use-i18n'
import { worktreeStateText } from '../../sessions/worktree-facts'
import { ticketDone } from '../../../../shared/git/worktree-preselect'
import { ownerParts } from '../../sessions/worktree-list'
import { useWorkflowStateStore } from '../../stores/workflow-state'

const props = defineProps<{
  /** Der Worktree; fehlt er, ist es der Hauptordner. */
  worktree: WorktreeView | undefined
  branch: string
}>()

const t = useMessages()
const workflow = useWorkflowStateStore()

/**
 * Ohne „Basis n neuer“: Den Abstand zur Basis nennt die Zeile darunter als
 * „n Commits zurück“ (WorktreeFacts.vue, worktree-management/16).
 */
const state = computed(() => {
  if (!props.worktree) return ''
  const { behind: _behind, ...worktree } = props.worktree
  return worktreeStateText(worktree, ticketDone(worktree.owner, workflow.tickets))
})
const missing = computed(() => props.worktree?.state?.kind === 'missing')
const owner = computed(() =>
  props.worktree
    ? ownerParts(props.worktree.owner, (id) => workflow.features.find((one) => one.id === id)?.title)
    : undefined
)
const base = computed(() => props.worktree?.base ?? '')
</script>

<template>
  <p class="meta">
    <template v-if="worktree">
      <template v-if="state">
        <span class="state" :class="{ missing }">{{ state }}</span>
        <span class="separator" aria-hidden="true">·</span>
      </template>
      <span class="owner">
        {{ owner?.feature ?? t.sidebar.worktreeList.noOwner }}
        <span v-if="owner?.number" class="number">{{ owner.number }}</span>
      </span>
      <span v-if="branch" class="separator" aria-hidden="true">·</span>
    </template>
    <bdi v-if="branch" class="mono branch">{{ branch }}</bdi>
    <template v-if="base">
      <span class="separator">←</span>
      <bdi class="mono base">{{ base }}</bdi>
    </template>
  </p>
</template>

<style scoped>
.meta {
  margin: 0 0 17px;
  color: var(--muted);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

.separator {
  margin-inline: 6px;
}

.state {
  color: var(--text);
  font-weight: 600;
}

.state.missing {
  color: var(--red);
}

.number {
  color: var(--hidden);
  font-family: var(--mono);
}

.mono {
  font-family: var(--mono);
  font-size: var(--text-s);
}
</style>
