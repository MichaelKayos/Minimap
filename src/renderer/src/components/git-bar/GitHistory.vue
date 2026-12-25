<script setup lang="ts">
/**
 * „Verlauf“ in der Git-Leiste (git/06, G4, G5): die Linie des aktuellen
 * Branches, aufgeklappt mit allem, was ihre Merges hereinholten; „Nur
 * Branch-Linie“ oben schaltet auf erste Eltern, „+n“ klappt einen Merge
 * einzeln. Ein Klick auf eine Zeile öffnet darunter die Details. Der Graph
 * liegt hinter der Liste und richtet sich nach ihren gemessenen Zeilen.
 */
import { computed, useTemplateRef } from 'vue'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import type { History } from '../../../../shared/git/history'
import { useMessages } from '../../composables/use-i18n'
import { useRowCenters } from '../../composables/use-row-centers'
import { pullRequestOf, refLabels } from '../../git-bar/commit-labels'
import { graphLayout, LANE_WIDTH } from '../../git-bar/history-graph'
import { historyRows, mergedCount } from '../../git-bar/history-rows'
import { useGitBarStore } from '../../stores/git-bar'
import { useGitHistoryStore } from '../../stores/git-history'
import AppIcon from '../ui/AppIcon.vue'
import GitBarSection from './GitBarSection.vue'
import GitHistoryGraph from '../git-review/GitHistoryGraph.vue'
import GitHistoryRow, { type ShownHistoryItem } from './GitHistoryRow.vue'

const props = defineProps<{
  history: History
  branch: string | null
  upstream: string | null
  shownDiff: GitDiffTarget | undefined
}>()
const emit = defineEmits<{ open: [target: GitDiffTarget] }>()

const t = useMessages()
const bar = useGitBarStore()
const store = useGitHistoryStore()
const list = useTemplateRef<HTMLElement>('list')
const centers = useRowCenters(list, '.commit-line[data-row]')

const rows = computed(() => historyRows(props.history.line, bar.firstParent, store.flipped))
const layout = computed(() => graphLayout(rows.value))
const lineByHash = computed(() => new Map(props.history.line.map((commit) => [commit.hash, commit])))
const graphWidth = (at: number) => `${(layout.value.widths[at] ?? 1) * LANE_WIDTH + 12}px`

/** Die Zeile eines Commits mit allem, was sie zeigt. */
const shown = computed<ShownHistoryItem[]>(() =>
  rows.value.map((row, at) => {
    const line = row.onLine ? lineByHash.value.get(row.commit.hash) : undefined
    const count = line ? mergedCount(line) : 0
    const pr = pullRequestOf(row.commit.subject)
    // Die Nummer eines Pull Requests in der Farbe seiner Seitenlinie (G5).
    const prTone = row.expanded ? layout.value.tone(at + 1, 1) : null
    return {
      row,
      at,
      graphWidth: graphWidth(at),
      fold: count > 0 ? { count, open: row.expanded } : undefined,
      pr,
      prStyle: prTone ? { color: `var(${prTone})` } : undefined,
      refs: refLabels(row.commit.refs, props.branch, props.upstream).map((ref) => ({
        ...ref,
        title: ref.kind === 'upstream' ? t.value.gitBar.history.upstream : undefined
      })),
      open: store.selected?.hash === row.commit.hash
    }
  })
)

function toggleFirstParent(): void {
  bar.setFirstParent(!bar.firstParent)
  store.resetMerges()
}
</script>

<template>
  <GitBarSection section="history" :title="t.gitBar.history.title">
    <template #actions>
      <button
        type="button"
        class="icon-button view-toggle"
        :aria-pressed="bar.firstParent"
        :aria-label="t.gitBar.history.firstParent"
        :title="t.gitBar.history.firstParent"
        @click="toggleFirstParent"
      >
        <AppIcon name="collapseAll" />
      </button>
    </template>
    <p v-if="history.line.length === 0" class="empty git-note">{{ t.gitBar.history.noCommits }}</p>
    <div v-else class="history">
      <GitHistoryGraph :rows="rows" :layout="layout" :centers="centers" />
      <ol ref="list" class="commits" :aria-label="t.gitBar.history.label(branch ?? 'HEAD')">
        <GitHistoryRow
          v-for="item in shown"
          :key="item.row.commit.hash"
          :item="item"
          :selected="store.selected"
          :shown-diff="shownDiff"
          @toggle-commit="store.toggleCommit($event)"
          @toggle-merge="store.toggleMerge($event)"
          @open="emit('open', $event)"
        />
      </ol>
      <div v-if="history.more" class="load-more" :style="{ '--graph-width': graphWidth(0) }">
        <button type="button" class="button small" @click="store.loadMore()">{{ t.gitBar.history.olderLoad }}</button>
      </div>
    </div>
  </GitBarSection>
</template>

<style scoped>
.history {
  position: relative;
  padding: 0 8px;
}

.commits {
  margin: 0;
  padding: 0;
  list-style: none;
}

.load-more {
  display: flex;
  padding: 8px 8px 0 var(--graph-width);
}

.view-toggle {
  width: 26px;
  height: 26px;
}

.view-toggle .ui-icon {
  width: 14px;
  height: 14px;
}

.view-toggle[aria-pressed='true'],
.view-toggle[aria-pressed='true']:hover {
  color: var(--text);
  background: var(--selected);
}
</style>
