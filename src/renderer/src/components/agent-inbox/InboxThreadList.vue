<script setup lang="ts">
import InboxListTitle from './InboxListTitle.vue'
import { queryTerms } from '../../../../shared/agent-inbox/inbox-search'
import { useInboxSearch } from '../../stores/inbox-deferrals'
import { computed, onMounted, onBeforeUnmount, useTemplateRef, watch } from 'vue'
import type { InboxDiagnostic } from '../../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { chatDeliveryStatus } from '../../agent-inbox/delivery-state'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import InboxThreadFacts from './InboxThreadFacts.vue'
import { useInboxViewStore } from '../../stores/inbox-view'
import { messagePreview, highlight, type ListRow } from '../../agent-inbox/lists'
import InboxFilters from './InboxFilters.vue'
import { nameOf, shortTime, type InboxFilter, type InboxRow } from '../../agent-inbox/threads'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useInboxReferences } from '../../composables/use-inbox-references'

const props = defineProps<{
  rows: ListRow[]
  profiles: AgentProfile[]
  lists: Record<InboxFilter, ListRow[]>
  selectedId: string | undefined
  diagnostics: InboxDiagnostic[]
}>()

const filter = defineModel<InboxFilter>('filter', { required: true })
const search = defineModel<string>('search', { required: true })
const emit = defineEmits<{ select: [row: ListRow] }>()
const t = useMessages()
const memory = useInboxViewStore()
const lookup = useInboxSearch()
const terms = computed(() => queryTerms(search.value))
const list = useTemplateRef('list')
let timer: ReturnType<typeof setTimeout> | undefined
function saveTop() {
  clearTimeout(timer)
  const top = list.value?.scrollTop
  if (top !== undefined && top >= 0 && top !== memory.preferences.listTop) memory.configure({ listTop: top })
}
function scroll() {
  clearTimeout(timer)
  timer = setTimeout(saveTop, 250)
}
function reveal() {
  list.value?.querySelector('[aria-current=true]')?.scrollIntoView?.({ block: 'nearest' })
}
onMounted(() => {
  if (list.value) list.value.scrollTop = memory.preferences.listTop
  if (!memory.preferences.listTop) reveal()
})
onBeforeUnmount(saveTop)
watch(() => props.selectedId, reveal, { flush: 'post' })
const delivery = useInboxDelivery()
const references = useInboxReferences()

const time = (timestamp: string): string => shortTime(timestamp, currentLocale())

function state({ invalid, questions, thread, attention }: InboxRow): 'invalid' | 'archived' | 'needs' | undefined {
  if (invalid) return 'invalid'
  if (thread.lifecycle === 'archived') return 'archived'
  return (attention ?? questions) > 0 ? 'needs' : undefined
}

function snippet(row: InboxRow) {
  if (!row.latest) return undefined
  return {
    sender: nameOf(row.latest.from, props.profiles, t.value.inbox.owner),
    body: messagePreview(row.latest.body)
  }
}

function factsFor(row: ListRow) {
  const local = row.action?.id.startsWith('delivery:') ? undefined : state(row)
  const records = delivery.byThread.get(row.thread.id) ?? []
  const status = records.find((d) => 'delivery:' + d.id === row.action?.id)?.status ?? chatDeliveryStatus(records)
  const link = row.thread.references[0]
  if (![local, status, row.unread, link].some(Boolean)) return
  return { local, status, stuck: row.action?.stuck, unread: row.unread, reference: link && references.label(link) }
}
const items = computed(() =>
  props.rows.map((row) => {
    const timestamp = row.latest?.createdAt ?? row.thread.createdAt
    return {
      row,
      selected: row.key === props.selectedId ? ('true' as const) : undefined,
      timestamp,
      time: time(timestamp),
      excerpt: highlight(terms.value, row.excerpt && messagePreview(row.excerpt)),
      snippet: memory.preferences.compact ? undefined : snippet(row),
      group: search.value.trim() ? undefined : row.group,
      facts: factsFor(row)
    }
  })
)
const empty = computed(() => !props.rows.length && !props.diagnostics.length)
const emptyLabel = computed(() => {
  if (lookup.failed) return t.value.inbox.searchTools.failed
  if (lookup.pending) return t.value.inbox.searchTools.searching
  return search.value
    ? t.value.inbox.noMatches
    : filter.value === 'needs'
      ? t.value.inbox.view.allDone
      : t.value.inbox.noChats
})
</script>

<template>
  <div class="chat-pane">
    <InboxFilters v-model:filter="filter" v-model:search="search" :lists="lists" />
    <ul ref="list" @scroll="scroll" class="chat-list" :aria-label="t.inbox.chats">
      <li v-for="item in items" :key="item.row.key">
        <h2 v-if="item.group" class="group-label">{{ t.inbox.view.groups[item.group] }}</h2>
        <button
          class="chat-item"
          :data-row="item.row.key"
          :class="{ unread: item.row.unread }"
          type="button"
          :aria-current="item.selected"
          @click="emit('select', item.row)"
        >
          <InboxListTitle class="title" :row="item.row" />
          <time :datetime="item.timestamp">{{ item.time }}</time>
          <span v-if="item.excerpt" class="snippet truncate"
            >{{ item.excerpt.before }}<mark>{{ item.excerpt.match }}</mark>{{ item.excerpt.after }}</span
          >
          <span v-else-if="item.snippet" class="snippet truncate">
            <b>{{ item.snippet.sender }}:</b> {{ item.snippet.body }}
          </span>
          <span v-if="item.row.deferred" class="facts">{{ t.inbox.filters.later }}</span>
          <InboxThreadFacts v-else-if="item.facts" class="facts" v-bind="item.facts" />
        </button>
      </li>
      <li
        v-for="diagnostic in diagnostics"
        :key="diagnostic.entry + diagnostic.reason"
        class="diagnostic inline-content"
      >
        <InboxThreadFacts local="invalid" :reference="diagnostic.entry" :reference-title="diagnostic.entry" />
      </li>
      <li v-if="empty" class="list-empty">
        {{ emptyLabel }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.chat-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border-right: 1px solid var(--line);
}

.chat-list {
  flex: 1;
  min-height: 0;
  display: grid;
  align-content: start;
  gap: 4px;
  margin: 0;
  padding: 0 8px 12px;
  overflow: auto;
  list-style: none;
}

.chat-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 3px 8px;
  width: 100%;
  min-width: 0;
  padding: 10px 10px 11px;
  border: 0;
  border-radius: var(--radius-m);
  color: var(--text);
  background: transparent;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.chat-item:hover {
  background: var(--hover);
}

.chat-item[aria-current='true'] {
  background: var(--selected);
}

.title {
  font-size: var(--text-m);
  font-weight: 600;
}

.unread .title {
  font-weight: 700;
}

time,
.snippet,
.facts,
.list-empty,
.diagnostic {
  font-size: var(--text-s);
}

time {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.snippet,
.facts {
  grid-column: 1 / -1;
}

.snippet,
.list-empty {
  color: var(--muted);
}

.list-empty,
.diagnostic {
  padding: 8px 10px;
}

.snippet b {
  color: var(--text);
  font-weight: 600;
}

@container inbox (max-width: 799px) {
  .chat-pane {
    border-right: 0;
  }
}
.group-label {
  font-size: var(--text-s);
  font-weight: 600;
  color: var(--muted);
  margin: 14px 10px 7px;
}
.chat-pane {
  container-type: inline-size;
}
mark:empty {
  display: none;
}
mark {
  background: var(--selected);
  color: var(--text);
  font-weight: 600;
}
</style>
