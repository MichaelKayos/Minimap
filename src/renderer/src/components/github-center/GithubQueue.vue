<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useGithubMessages } from '../../composables/use-github-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { active, filters, matchesRequest, nameOf, prState, forGithub } from '../../pull-requests/list'
import { attention, inboxFilters, matchesQueue, type QueueFilter } from '../../pull-requests/attention'
import type { PullRequest } from '../../../../shared/pull-requests'
const selected = defineModel<QueueFilter>({ required: true })
defineEmits<{ overview: [] }>()
const messages = useGithubMessages()
const c = computed(() => messages.value.githubCenter)
const words = computed(() => messages.value.pullRequests)
const store = usePullRequestsStore()
const items = computed(() => store.items.filter(forGithub))
const query = ref('')
const closed = ref(false)
const input = useTemplateRef<HTMLInputElement>('input')
const rows = computed(() =>
  items.value.filter(
    (item) =>
      (closed.value || active(item)) &&
      matchesQueue(item, selected.value, store.snapshot?.login ?? null) &&
      matchesRequest(item, query.value)
  )
)
const inboxCount = computed(
  () => items.value.filter((pr) => matchesQueue(pr, 'inbox', store.snapshot?.login ?? null)).length
)
function openInbox() {
  resetSearch()
  selected.value = 'inbox'
}
function reasons(pr: PullRequest) {
  const signals = pr.platform?.signals
  const labels = attention(pr, store.snapshot?.login ?? null).map((key) => {
    if (key === 'blocked' || key === 'review') return words.value.filters[key]
    if (key === 'unresolved') return c.value.unresolved + ' · ' + signals?.unresolved
    return c.value[key]
  })
  if (pr.platform && active(pr) && (!signals || signals.partial)) labels.push(c.value.unknownReview)
  return labels.join(' · ')
}
function resetSearch() {
  query.value = ''
  closed.value = false
}
function reset() {
  resetSearch()
  selected.value = 'all'
}
defineExpose({ focus: () => input.value?.focus(), resetSearch })
</script>
<template>
  <aside class="github-queue" :aria-label="c.queue">
    <div class="filters">
      <button v-if="store.id || store.creating" class="button quiet" @click="$emit('overview')">{{ c.summary }}</button>
      <strong v-else class="count">{{ words.title }} · {{ rows.length }}</strong>
      <button class="button small inbox" :aria-pressed="selected === 'inbox'" @click="openInbox">
        {{ c.inbox }} · {{ inboxCount }}
      </button>
      <input
        ref="input"
        type="search"
        v-model="query"
        :placeholder="c.searchShort"
        :aria-label="c.search"
        :title="c.search"
      />
      <div class="choices">
        <select v-model="selected" :aria-label="words.filter">
          <option v-for="key in filters" :key="key" :value="key">{{ words.filters[key] }}</option>
          <option value="github">{{ c.linked }}</option>
          <optgroup :label="c.inbox">
            <option v-for="key in inboxFilters" :key="key" :value="key">{{ c[key] }}</option>
          </optgroup>
        </select>
        <label><input type="checkbox" v-model="closed" />{{ words.includeClosed }}</label>
      </div>
    </div>
    <div class="list">
      <p v-if="!items.length && !store.loading">{{ c.empty }}</p>
      <p v-else-if="!rows.length">
        {{ words.noResults }} <button class="button small" @click="reset">{{ words.reset }}</button>
      </p>
      <button
        v-for="item in rows"
        :key="item.id"
        class="request"
        :aria-current="store.id === item.id && !store.creating ? 'true' : undefined"
        @click="store.open(item.id)"
      >
        <small>{{ item.platform?.repository }} {{ words[prState(item)] }}</small>
        <strong>{{ nameOf(item) }}</strong>
        <small>{{ item.branch }} → {{ item.base }}</small>
        <small class="reasons">{{ reasons(item) }}</small>
      </button>
    </div>
  </aside>
</template>
<style scoped>
.inbox[aria-pressed='true'] {
  background: var(--selected);
}
.request .reasons {
  color: var(--amber);
  font-family: inherit;
}
.reasons:empty {
  display: none;
}
.github-queue {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border-right: 1px solid var(--line);
}
.filters {
  min-width: 0;
  display: grid;
  gap: 8px;
  padding: 12px;
  border-bottom: 1px solid var(--line);
}
.choices,
.choices label {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.choices {
  justify-content: space-between;
}
.count {
  padding-block: 5px;
}
input[type='search'],
select {
  min-width: 0;
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-s);
  padding: 6px;
  font: inherit;
}
.list {
  overflow: auto;
  min-height: 0;
}
.list p {
  padding: 0 12px;
  color: var(--muted);
}
.request {
  display: grid;
  width: 100%;
  text-align: left;
  gap: 4px;
  padding: 12px 14px;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--line);
  color: inherit;
  font: inherit;
  overflow-wrap: anywhere;
}
.request small:last-child {
  font-family: var(--mono);
}
.request:hover {
  background: var(--hover);
}
.request[aria-current] {
  background: var(--selected);
  box-shadow: inset 3px 0 var(--accent);
}
.request:focus-visible {
  outline-offset: -2px;
}
</style>
