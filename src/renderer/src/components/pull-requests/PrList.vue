<script setup lang="ts">
import { computed } from 'vue'
import { prStages, type PullRequest } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePrRanking } from '../../composables/use-pr-ranking'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useWorkContextsStore } from '../../stores/work-contexts'
import { active, matchesFilter, matchesRequest } from '../../pull-requests/list'
import PrListItem from './PrListItem.vue'
import PrFilters from './PrFilters.vue'

const store = usePullRequestsStore()
const contexts = useWorkContextsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const names = computed(() => new Map(contexts.contexts.map((c) => [c.id, c.title])))
const contextName = (p: PullRequest) =>
  p.contextId ? (names.value.get(p.contextId) ?? p.contextId) : m.value.unassigned
const stageName = (p: PullRequest) => (p.stage ? m.value.stages[p.stage] : m.value.unknown)
const sort = computed(() => store.sort)
function sortValue(p: PullRequest) {
  return { rank: '', name: p.title, context: contextName(p), assignee: p.assignees.join(', '), stage: stageName(p) }[
    sort.value
  ]
}
function matches(p: PullRequest) {
  if (store.context && store.context !== p.contextId) return false
  if (store.stage && store.stage !== p.stage) return false
  if (store.assignee && !p.assignees.includes(store.assignee)) return false
  return matchesSearch(p)
}
function matchesSearch(p: PullRequest) {
  if (!matchesFilter(p, store.filter, store.snapshot?.login ?? null)) return false
  return matchesRequest(p, store.query, contextName(p))
}
const rows = computed(() => {
  const items = store.items.filter(matches)
  if (sort.value !== 'rank') items.sort((a, b) => sortValue(a).localeCompare(sortValue(b)))
  return [...items.filter(active), ...items.filter((p) => store.includeClosed && !active(p))]
})
const groups = computed(() => {
  if (!store.grouped) return [{ key: 'all', title: '', items: rows.value, count: rows.value.filter(active).length }]
  return [...prStages, null]
    .map((stage) => ({
      key: stage ?? 'unknown',
      title: stage ? m.value.stages[stage] : m.value.unknown,
      items: rows.value.filter((p) => p.stage === stage),
      count: rows.value.filter((p) => p.stage === stage && active(p)).length
    }))
    .filter((group) => group.items.length)
})
const ranking = usePrRanking(() => rows.value)
const { marker, changed } = ranking
const scope = computed(() => {
  if (changed.value) return m.value.rank + ' ' + store.ranks.get(changed.value)
  if (store.grouped) return m.value.within
  return store.filter !== 'all' || store.query || store.context || store.stage || store.assignee
    ? m.value.restricted
    : ''
})
const noAccount = computed(() => store.filter === 'mine' && !!store.snapshot?.syncedAt && store.snapshot.login === null)
function reset() {
  store.filter = 'all'
  store.query = ''
  store.context = ''
  store.stage = ''
  store.assignee = ''
  store.includeClosed = true
}
</script>
<template>
  <PrFilters :names="names" />
  <p v-if="noAccount" role="status">{{ m.noAccount }}</p>
  <p v-if="!store.items.length" role="status">{{ m.empty }}</p>
  <div v-else-if="!rows.length" class="pr-row">
    <p role="status">{{ m.noResults }}</p>
    <button class="button" @click="reset">{{ m.reset }}</button>
  </div>
  <div v-else>
    <div class="pr-row rank-bar pr-muted">
      <span>{{ sort === 'rank' ? m.priority : m[sort] }} · {{ rows.length }}</span>
      <span role="status">{{ scope }}</span>
    </div>
    <div
      :class="{ board: store.grouped }"
      @dragleave="
        (e) => {
          if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) marker = undefined
        }
      "
    >
      <section v-for="group in groups" :key="group.key">
        <h2 v-if="store.grouped">{{ group.title }} · {{ group.items.length }}</h2>
        <PrListItem
          v-for="pr in group.items"
          :key="pr.id"
          :pr="pr"
          :count="group.count"
          :context="contextName(pr)"
          :stage="stageName(pr)"
          :ranking="ranking"
        />
      </section>
    </div>
  </div>
</template>
<style scoped>
.rank-bar {
  justify-content: space-between;
  margin-bottom: 4px;
}
.board {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr));
  gap: 16px;
}
</style>
