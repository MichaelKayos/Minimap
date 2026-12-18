<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useInboxSearchKey } from '../../composables/use-inbox-search-key'
import { queryTerms } from '../../../../shared/agent-inbox/inbox-search'
import { inboxFilters, type InboxFilter } from '../../../../shared/agent-inbox/view-memory'
import { useInboxViewStore } from '../../stores/inbox-view'
import { useMessages } from '../../composables/use-i18n'
import type { ListRow } from '../../agent-inbox/lists'
import InboxViewOptions from './InboxViewOptions.vue'
import AppIcon from '../ui/AppIcon.vue'
const props = defineProps<{ lists: Record<InboxFilter, ListRow[]> }>()
const filter = defineModel<InboxFilter>('filter', { required: true })
const search = defineModel<string>('search', { required: true })
const memory = useInboxViewStore()
const t = useMessages()
const options = ref(false)
const terms = computed(() => queryTerms(search.value))
const searchField = useTemplateRef('searchField')
// Strg+F fokussiert die Suche (suche/07, Q13); schmal weicht dafür der Chat wie bei der Taste der Inbox.
const searchKey = useInboxSearchKey(searchField, () => memory.configure({ conversation: false, details: false }))
function remove(index: number) {
  search.value = terms.value
    .filter((_, i) => i !== index)
    .map((term) => term.raw)
    .join(' ')
}
const basic = inboxFilters.slice(0, 3)
const counts = computed(() => ({
  needs: props.lists.needs.length,
  all: props.lists.all.length,
  unread: props.lists.unread.length,
  running: props.lists.running.length,
  failed: props.lists.failed.length,
  later: props.lists.later.length,
  halted: props.lists.halted.length,
  archive: props.lists.archive.length
}))
</script>
<template>
  <div class="filters">
    <div class="filter-options segmented" role="group" :aria-label="t.inbox.filterLabel">
      <button v-for="name in basic" :key="name" type="button" :aria-pressed="filter === name" @click="filter = name">
        {{ t.inbox.filters[name] }}
        <span class="count" :class="{ needs: name === 'needs' && counts[name] }">{{ counts[name] }}</span>
      </button>
      <button class="view-options" :aria-label="t.inbox.view.label" aria-haspopup="dialog" @click="options = true">
        <AppIcon name="more" />
      </button>
    </div>
    <InboxViewOptions
      v-if="options"
      :filter="filter"
      :counts="counts"
      @close="options = false"
      @choose="filter = $event"
      @search="search = $event"
    />
    <span class="search-field">
      <input
        ref="searchField"
        maxlength="1000"
        v-model="search"
        class="search"
        type="search"
        :placeholder="t.inbox.search"
        :aria-label="t.inbox.search"
        :aria-keyshortcuts="searchKey.shortcuts"
      />
      <kbd v-if="!search" class="key-hint field-key" aria-hidden="true">{{ searchKey.label }}</kbd>
    </span>
    <div v-if="terms.some((term) => term.key)" class="chips">
      <template v-for="(term, index) in terms" :key="index">
        <button
          v-if="term.key"
          class="button quiet small"
          :aria-label="t.inbox.searchTools.remove(term.raw)"
          @click="remove(index)"
        >
          {{ term.raw }}<AppIcon name="close" />
        </button>
      </template>
    </div>
    <button
      v-if="memory.preferences.label"
      class="button quiet extra"
      @click="memory.configure({ label: undefined, selected: null, action: null })"
    >
      {{ memory.preferences.label }} <AppIcon name="close" />
    </button>
    <button v-if="!basic.includes(filter)" class="button quiet extra" @click="filter = 'all'">
      {{ t.inbox.filters[filter] }} <AppIcon name="close" />
    </button>
  </div>
</template>
<style scoped>
.filters {
  display: grid;
  gap: 8px;
  padding: 12px 12px 8px;
}

.filter-options {
  flex-wrap: wrap;
}

.filter-options button {
  flex: auto;
  padding: 3px 4px;
  white-space: nowrap;
  font-size: var(--text-s);
}

.filter-options button[aria-pressed='true'] {
  font-weight: 600;
}

.filter-options button:focus-visible {
  outline-offset: -2px;
}

.count {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.count.needs {
  color: var(--amber);
  font-weight: 600;
}

.search {
  min-width: 0;
  width: 100%;
  min-height: 34px;
  padding: 6px 64px 6px 8px;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  color: var(--text);
  background: var(--inset);
  font: inherit;
}

.search::placeholder {
  color: var(--muted);
}

.filter-options .view-options {
  display: grid;
  place-items: center;
  flex: 0 0 32px;
}
.extra {
  justify-self: start;
}

@container (max-width:305px) {
  .filter-options button {
    padding-inline: 3px;
  }
  .filter-options .count {
    display: block;
  }
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
}
.chips button {
  border-color: var(--line);
  white-space: normal;
  overflow-wrap: anywhere;
  max-width: 100%;
}
</style>
