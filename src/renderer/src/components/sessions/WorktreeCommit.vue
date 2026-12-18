<script setup lang="ts">
/**
 * Ein Commit in der Ansicht eines Worktrees zum Aufklappen (worktree-management/34,
 * Q55): kurzer Commit, Betreff, Autor, wann; darunter der Rest der Nachricht, wie
 * der Autor ihn umbrach, und die Dateien des Commits wie in „Geänderte Dateien“.
 */
import { computed, ref, useId, useTemplateRef } from 'vue'
import type { BranchCommit } from '../../../../shared/git/worktree-details'
import { commitOf, type WorktreeComparison } from '../../../../shared/git/worktree-diff'
import { useMessages } from '../../composables/use-i18n'
import { useReturnFocus } from '../../composables/use-return-focus'
import { shortHash, SHOWN_FILES, type Place } from '../../sessions/worktree-details'
import { useWorktreeCommitsStore } from '../../stores/worktree-commits'
import { formatTime, formatWhen } from '../../util/format'
import AppIcon from '../ui/AppIcon.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import WorktreeCappedList from './WorktreeCappedList.vue'
import WorktreeFileRow from './WorktreeFileRow.vue'
import './worktree-details.css'

const props = defineProps<{
  commit: BranchCommit
  place: Place & { worktree: string }
  /** Die Ansicht ist verborgen, etwa hinter dem Diff. */
  hidden: boolean
}>()

const t = useMessages()
const words = computed(() => t.value.environment.worktree.details)
const commits = useWorktreeCommitsStore()
const bodyId = useId()
const root = useTemplateRef('root')
const limit = ref(SHOWN_FILES)

const open = computed(() => commits.opened.has(props.commit.hash))
const read = computed(() => (open.value ? commits.reads.get(props.commit.hash) : undefined))
const content = computed(() => (read.value?.kind === 'read' ? read.value.commit : undefined))
const files = computed(() => content.value?.files ?? [])
const comparison = computed<WorktreeComparison>(() => ({ kind: 'commit', hash: props.commit.hash }))

useReturnFocus({
  root: () => root.value,
  hidden: () => props.hidden,
  owns: (target) => target.worktree === props.place.worktree && commitOf(target.comparison) === props.commit.hash,
  rows: () => files.value,
  limit,
  fallback: (element) => [
    element.querySelector<HTMLElement>('.commit-row'),
    element.closest('section')?.querySelector<HTMLElement>('.section-toggle')
  ]
})
</script>

<template>
  <div ref="root">
    <button
      type="button"
      class="commit-row"
      :aria-expanded="open"
      :aria-controls="open ? bodyId : undefined"
      @click="commits.toggle(place.worktree, commit.hash)"
    >
      <AppIcon name="right" class="worktree-chev" />
      <span class="hash">{{ shortHash(commit.hash) }}</span>
      <span class="subject truncate">{{ commit.subject }}</span>
      <span class="author truncate">{{ commit.author }}</span>
      <time class="when" :datetime="new Date(commit.time).toISOString()" :title="formatTime(commit.time)">
        {{ formatWhen(commit.time) }}
      </time>
    </button>
    <div v-if="open" :id="bodyId" class="commit-body">
      <LoadingNotice v-if="read?.kind === 'reading'" class="reading" :label="words.reading" />
      <p v-else-if="read?.kind === 'failed'" class="failed" role="alert">{{ words.commitFailed[read.reason] }}</p>
      <template v-else-if="content">
        <p v-if="content.body" class="commit-message">{{ content.body }}</p>
        <p v-if="!files.length" class="empty">{{ words.noChanges }}</p>
        <WorktreeCappedList v-else v-model:limit="limit" :items="files" :total="content.fileCount">
          <template #item="{ item: file }">
            <WorktreeFileRow :file="file" :place="place" :comparison="comparison" />
          </template>
        </WorktreeCappedList>
      </template>
    </div>
  </div>
</template>

<style scoped>
.commit-row {
  display: flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  min-height: 28px;
  padding: 0 8px 0 2px;
  color: var(--text);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font: inherit;
  font-size: var(--text-m);
  text-align: left;
  cursor: pointer;
}

.commit-row:hover {
  background: var(--hover);
}

.worktree-chev {
  flex: none;
  width: 12px;
  height: 12px;
  color: var(--hidden);
}

.hash {
  flex: none;
  color: var(--hidden);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.subject {
  flex: 1;
  min-width: 0;
}

.author {
  flex: 0 1 auto;
  max-width: 30%;
  color: var(--muted);
}

.when {
  flex: none;
  color: var(--hidden);
  font-size: var(--text-s);
}

.commit-body {
  margin: 2px 0 10px 22px;
  padding-left: 12px;
  border-left: 1px solid var(--line);
}

.commit-message {
  margin: 4px 8px 8px;
  color: var(--muted);
  font: var(--text-s) / 1.6 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.reading,
.failed {
  margin: 0;
  padding: 2px 8px;
  font-size: var(--text-m);
}

.failed {
  color: var(--red);
}
</style>
