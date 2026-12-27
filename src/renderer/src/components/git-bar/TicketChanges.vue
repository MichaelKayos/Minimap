<script setup lang="ts">
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { worktreeName } from '../../../../shared/git/worktrees'
import { useTicketChanges, type TicketChanges } from '../../composables/use-ticket-changes'
import type { TicketNotes } from '../../composables/use-ticket-notes'
import { useMessages } from '../../composables/use-i18n'
import { reviewFiles, type ReviewFile } from '../../git-bar/review-files'
import WorktreeReview from './WorktreeReview.vue'

const props = defineProps<{
  ticket: Ticket
  notes?: TicketNotes
  changes?: TicketChanges
  initial?: Pick<ReviewFile, 'path' | 'source'>
}>()
const emit = defineEmits<{ select: [file: ReviewFile] }>()
const t = useMessages()
const state = props.changes ?? useTicketChanges(() => props.ticket)
const hasFiles = computed(() => state.details && reviewFiles(state.details).length > 0)
const choice = computed({ get: () => state.selected?.path ?? '', set: state.select })
</script>
<template>
  <section class="ticket-changes">
    <div class="comparison">
      <select v-if="state.worktrees.length > 1" v-model="choice" :aria-label="t.environment.worktree.label">
        <option disabled value="">{{ t.gitBar.review.chooseWorktree }}</option>
        <option v-for="tree in state.worktrees" :key="tree.path" :value="tree.path">{{ tree.path }}</option>
      </select>
      <bdi v-else-if="state.selected" :title="state.selected.path">{{ worktreeName(state.selected.path) }}</bdi>
      <span role="status">{{ state.label }}</span>
    </div>
    <div
      v-if="
        !state.details &&
        'reason' in state.summary &&
        state.summary.reason !== 'loading' &&
        state.summary.reason !== 'choose'
      "
      class="unavailable"
    >
      <span>{{ t.workflow.review.noRevision }}</span>
      <slot name="unavailable" />
    </div>
    <p v-if="notes?.originMissing" role="status">{{ t.workflow.reviewChat.missing }}</p>
    <WorktreeReview
      v-if="state.selected && state.details && hasFiles && state.review.ready"
      :key="JSON.stringify([ticket.path, state.selected.path])"
      :review="state.review"
      :notes="notes"
      :worktree="state.selected.path"
      :details="state.details"
      v-bind="initial ? { initial } : {}"
      @select="emit('select', $event)"
    >
      <template #actions="data"><slot name="actions" v-bind="data" /></template>
      <template #line="data"><slot name="line" v-bind="data" /></template>
    </WorktreeReview>
    <p v-else-if="'files' in state.summary && state.summary.files === 0">
      {{ t.environment.worktree.details.noChanges }}
    </p>
  </section>
</template>
<style scoped>
.unavailable {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 18px var(--page-inline);
  color: var(--muted);
  font-size: var(--text-m);
}
.ticket-changes {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
}
.comparison {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
  padding: 8px 10px;
  border-bottom: 1px solid var(--line);
}
select,
bdi {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
p {
  padding: 10px;
}
</style>
