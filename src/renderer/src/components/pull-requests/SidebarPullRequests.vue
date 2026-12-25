<script setup lang="ts">
import { openRequests } from '../../pull-requests/page'
import { computed, onMounted } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { usePrRanking } from '../../composables/use-pr-ranking'
import { usePrDraftsStore } from '../../stores/pr-drafts'
import { isFastlane } from '../../../../shared/pr-labels'
import { githubOf } from '../../../../shared/pr-platform'
import type { PullRequest } from '../../../../shared/pull-requests'
import AppIcon from '../ui/AppIcon.vue'
import { nameOf } from '../../pull-requests/list'

const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const actions = useSidebarActions()
const store = usePullRequestsStore()
const drafts = usePrDraftsStore()
const favorites = computed(() => {
  const saved = new Map(store.items.filter((pr) => pr.favorite).map((pr) => [pr.id, pr]))
  const ids = store.snapshot?.favoriteOrder ?? [...saved.keys()]
  return ids.flatMap((id) => saved.get(id) ?? [])
})
const { start, over, drop, finish, step, marker } = usePrRanking(() => favorites.value, true)
function stateOf(pr: PullRequest) {
  if (pr.merged) return m.value.merged
  if (pr.closed) return m.value.closed
  return pr.stage ? m.value.stages[pr.stage] : m.value.unknown
}
function ready(pr: PullRequest) {
  return pr.contextId && pr.worktree && !pr.closed
}
function lineAt(pr: PullRequest) {
  const here = marker.value
  if (here?.id !== pr.id) return
  return here.after ? 'after' : 'before'
}
function resume(pr: PullRequest) {
  if (!pr.contextId) return
  drafts.selected.set(pr.contextId, pr.id)
  void actions.openWorkContext(pr.contextId)
}
onMounted(() => {
  if (!store.snapshot && !store.loading) void store.load()
})
async function show(id?: string) {
  if (!(await openRequests(actions))) return
  if (id) store.open(id)
  else store.showList('')
}
</script>
<template>
  <section class="pr-sidebar">
    <button class="button" @click="show()">{{ m.allPullRequests }}</button>
    <details open>
      <summary>{{ m.filters.favorites }} · {{ favorites.length }}</summary>
      <p v-if="!favorites.length">{{ store.loading ? m.loading : m.emptyFavorites }}</p>
      <div
        v-for="pr in favorites"
        :key="pr.id"
        class="favorite"
        :class="lineAt(pr)"
        @dragover="over($event, pr)"
        @drop="drop($event, pr)"
      >
        <button
          v-if="favorites.length > 1"
          :id="'favorite-rank-' + pr.id"
          class="button quiet"
          draggable="true"
          :title="m.grip"
          :aria-label="m.grip + ' · ' + pr.title"
          @dragstart="start($event, pr)"
          @dragend="finish"
          @keydown.alt.up.prevent="step(pr, -1)"
          @keydown.alt.down.prevent="step(pr, 1)"
        >
          <AppIcon name="grip" />
        </button>
        <button class="entry" :aria-current="store.id === pr.id ? 'page' : undefined" @click="show(pr.id)">
          {{ nameOf(pr)
          }}<small
            >{{ stateOf(pr)
            }}<template v-if="isFastlane(githubOf(pr)?.labels ?? [])">
              · {{ t.workflow.features.fastlane }}</template
            ></small
          >
        </button>
        <button
          v-if="ready(pr)"
          class="button quiet"
          :title="m.resume"
          :aria-label="m.resume + ' · ' + pr.title"
          @click="resume(pr)"
        >
          <AppIcon name="play" />
        </button>
      </div>
    </details>
  </section>
</template>
<style scoped>
.favorite {
  display: flex;
  align-items: center;
  border-block: 1px solid transparent;
}
.favorite button {
  min-width: 0;
  padding: 4px;
}
.before {
  border-top-color: var(--accent);
}
.after {
  border-bottom-color: var(--accent);
}
.pr-sidebar {
  padding: 10px;
  overflow: auto;
  min-width: 0;
}
summary {
  margin: 12px 0;
  cursor: pointer;
}
.entry {
  display: grid;
  width: 100%;
  text-align: left;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
  padding: 7px;
  overflow-wrap: anywhere;
}
.entry:hover {
  background: var(--hover);
}
.entry[aria-current] {
  background: var(--selected);
}
small,
p {
  font-size: var(--text-s);
  color: var(--muted);
}
</style>
