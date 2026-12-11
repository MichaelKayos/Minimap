<script setup lang="ts">
/**
 * Die Commits des Branches seit der Abzweigung in der Ansicht eines Worktrees
 * (worktree-management/16): kurzer Commit, Betreff, Autor, wann. Die Zahl in
 * der Überschrift zählt alle, auch über der Grenze des Hauptprozesses.
 */
import type { BranchCommit } from '../../../../shared/git/worktree-details'
import { useMessages } from '../../composables/use-i18n'
import { shortHash, SHOWN_COMMITS } from '../../sessions/worktree-details'
import { formatTime, formatWhen } from '../../util/format'
import WorktreeListSection from './WorktreeListSection.vue'

defineProps<{
  /** `undefined`: Git sagte dazu nichts Lesbares. */
  commits: BranchCommit[] | undefined
  total: number
}>()

const t = useMessages()
</script>

<template>
  <WorktreeListSection
    class="worktree-commits"
    :heading="t.environment.worktree.details.commits"
    :items="commits"
    :total="total"
    :cap="SHOWN_COMMITS"
    :empty="t.environment.worktree.details.noCommits"
  >
    <template #item="{ item: commit }">
      <div class="commit-row">
        <span class="hash">{{ shortHash(commit.hash) }}</span>
        <span class="subject truncate">{{ commit.subject }}</span>
        <span class="author truncate">{{ commit.author }}</span>
        <time class="when" :datetime="new Date(commit.time).toISOString()" :title="formatTime(commit.time)">
          {{ formatWhen(commit.time) }}
        </time>
      </div>
    </template>
  </WorktreeListSection>
</template>

<style scoped>
.commit-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 28px;
  padding: 0 8px;
  font-size: var(--text-m);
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
  white-space: nowrap;
}

.author {
  flex: 0 1 auto;
  max-width: 30%;
  color: var(--muted);
  white-space: nowrap;
}

.when {
  flex: none;
  color: var(--hidden);
  font-size: var(--text-s);
}
</style>
