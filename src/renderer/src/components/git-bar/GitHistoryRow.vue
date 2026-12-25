<script setup lang="ts">
/**
 * Eine Commit-Zeile im Verlauf der Git-Leiste (git/06, G4, G5): Refs, Betreff
 * (oder Pull-Request-Nummer mit Branch), Zeit, „+n“-Schalter für Merges und
 * aufgeklappte Commit-Details darunter.
 */
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { useMessages } from '../../composables/use-i18n'
import type { HistoryRow } from '../../git-bar/history-rows'
import type { CommitRead } from '../../stores/git-history'
import { formatTime, formatWhen } from '../../util/format'
import AppIcon from '../ui/AppIcon.vue'
import GitCommitDetails from '../git-review/GitCommitDetails.vue'

export interface ShownHistoryItem {
  row: HistoryRow
  at: number
  graphWidth: string
  fold: { count: number; open: boolean } | undefined
  pr: { number: string; branch: string } | undefined
  prStyle: { color: string } | undefined
  refs: { name: string; kind: 'head' | 'upstream' | 'other'; title: string | undefined }[]
  open: boolean
}

defineProps<{
  item: ShownHistoryItem
  selected: { hash: string; read: CommitRead } | undefined
  shownDiff: GitDiffTarget | undefined
}>()
const emit = defineEmits<{
  toggleCommit: [hash: string]
  toggleMerge: [hash: string]
  open: [target: GitDiffTarget]
}>()

const t = useMessages()
</script>

<template>
  <li class="commit" :class="{ open: item.open, side: !item.row.onLine }" :style="{ '--graph-width': item.graphWidth }">
    <div class="commit-line" :data-row="item.at">
      <button
        type="button"
        class="commit-row"
        :aria-expanded="item.open"
        :title="item.row.commit.subject"
        @click="emit('toggleCommit', item.row.commit.hash)"
      >
        <span v-if="item.refs.length" class="labels">
          <span v-for="ref in item.refs" :key="ref.name" class="ref" :class="ref.kind" :title="ref.title">
            <span>{{ ref.name }}</span>
          </span>
        </span>
        <span class="subject">
          <template v-if="item.pr">
            <span class="pr" :style="item.prStyle">{{ item.pr.number }}</span> {{ item.pr.branch }}
          </template>
          <template v-else>{{ item.row.commit.subject }}</template>
        </span>
        <time class="when" :title="formatTime(item.row.commit.time)">{{ formatWhen(item.row.commit.time) }}</time>
      </button>
      <button
        v-if="item.fold"
        type="button"
        class="fold"
        :aria-expanded="item.fold.open"
        :aria-label="t.gitBar.history.fold(item.fold.count, item.fold.open)"
        @click="emit('toggleMerge', item.row.commit.hash)"
      >
        <AppIcon name="right" />+{{ item.fold.count }}
      </button>
    </div>
    <GitCommitDetails
      v-if="item.open && selected"
      :hash="selected.hash"
      :read="selected.read"
      :shown-diff="shownDiff"
      @open="(target) => emit('open', target)"
    />
  </li>
  <li v-if="item.row.more > 0" class="more-merged" :style="{ '--graph-width': item.graphWidth }">
    {{ t.gitBar.history.more(item.row.more) }}
  </li>
</template>

<style scoped>
.commit-line {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 30px;
  padding: 0 4px 0 var(--graph-width);
  border-radius: var(--radius-s);
}

.commit-line:hover {
  background: var(--hover);
}

.commit.open > .commit-line {
  background: var(--selected);
}

.commit-row {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 4px 6px;
  flex-wrap: wrap;
  min-width: 0;
  min-height: 30px;
  padding: 4px 4px 4px 0;
  color: var(--text);
  background: none;
  border: 0;
  font-size: var(--text-m);
  text-align: left;
  cursor: pointer;
}

.commit-row:focus-visible {
  outline-offset: -2px;
}

.labels {
  display: flex;
  flex-wrap: wrap;
  max-width: 100%;
  gap: 4px;
}

.subject {
  flex: 1 1 6ch;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pr {
  color: var(--hidden);
  font: var(--text-s) var(--mono);
}

.when {
  flex: none;
  color: var(--hidden);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.ref {
  display: inline-flex;
  flex: none;
  align-items: center;
  max-width: 100%;
  height: 18px;
  padding: 0 6px;
  overflow: hidden;
  color: var(--muted);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
  font: var(--text-s) / 1 var(--mono);
  white-space: nowrap;
}

.ref span {
  overflow: hidden;
  text-overflow: ellipsis;
}

.ref.head {
  color: var(--text);
  border-color: var(--muted);
}

/* „+n“ an einem Merge: eigenes Ziel, damit der Klick auf die Zeile die Details öffnet. */
.fold {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
  min-width: 48px;
  height: 22px;
  padding: 0 6px 0 4px;
  color: var(--muted);
  background: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  font: var(--text-s) var(--sans);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

.fold:hover {
  color: var(--text);
  border-color: var(--line-hover);
  background: var(--hover);
}

.fold .ui-icon {
  width: 11px;
  height: 11px;
  transition: transform 0.12s ease-out;
}

.fold[aria-expanded='true'] {
  color: var(--text);
  border-color: var(--line-strong);
}

.fold[aria-expanded='true'] .ui-icon {
  transform: rotate(90deg);
}

.more-merged {
  padding: 0 6px 4px var(--graph-width);
  color: var(--hidden);
  font-size: var(--text-s);
}

@media (prefers-reduced-motion: reduce) {
  .fold .ui-icon {
    transition: none;
  }
}
</style>
