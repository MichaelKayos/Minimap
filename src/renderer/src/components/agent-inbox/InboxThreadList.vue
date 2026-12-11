<script setup lang="ts">
import { computed } from 'vue'
import type { AgentProfile, InboxDiagnostic } from '../../../../shared/agent-inbox/model'
import { chatDeliveryStatus } from '../../agent-inbox/delivery-state'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'
import { inboxFilters, nameOf, type InboxFilter, type InboxRow } from '../../agent-inbox/threads'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useInboxReferences } from '../../composables/use-inbox-references'

const props = defineProps<{
  rows: InboxRow[]
  profiles: AgentProfile[]
  counts: Record<InboxFilter, number>
  selectedId: string | undefined
  diagnostics: InboxDiagnostic[]
}>()

const filter = defineModel<InboxFilter>('filter', { required: true })
const search = defineModel<string>('search', { required: true })
const emit = defineEmits<{ select: [row: InboxRow] }>()
const t = useMessages()
const delivery = useInboxDelivery()
const references = useInboxReferences()

function time(timestamp: string): string {
  const date = new Date(timestamp)
  const options: Intl.DateTimeFormatOptions =
    date.toDateString() === new Date().toDateString() ? { timeStyle: 'short' } : { dateStyle: 'short' }
  return new Intl.DateTimeFormat(currentLocale(), options).format(date)
}

function state({ invalid, questions, thread }: InboxRow): 'invalid' | 'archived' | 'needs' | undefined {
  if (invalid) return 'invalid'
  if (thread.lifecycle === 'archived') return 'archived'
  return questions > 0 ? 'needs' : undefined
}

function snippet(row: InboxRow) {
  if (!row.latest) return undefined
  return {
    sender: nameOf(row.latest.from, props.profiles, t.value.inbox.owner),
    body: row.latest.body.slice(0, 256).replace(/\s+/g, ' ').trim()
  }
}

const items = computed(() =>
  props.rows.map((row) => {
    const local = state(row)
    const status = chatDeliveryStatus(delivery.byThread.get(row.thread.id) ?? [])
    const link = row.thread.references[0]
    const timestamp = row.latest?.createdAt ?? row.thread.createdAt
    return {
      row,
      status,
      local,
      selected: row.thread.id === props.selectedId ? ('true' as const) : undefined,
      timestamp,
      time: time(timestamp),
      snippet: snippet(row),
      reference: link && references.label(link),
      hasFacts: Boolean(local || status || row.unread || link)
    }
  })
)
const empty = computed(() => !props.rows.length && !props.diagnostics.length)
const emptyLabel = computed(() => (search.value ? t.value.inbox.noMatches : t.value.inbox.noChats))
</script>

<template>
  <div class="chat-pane">
    <div class="filters">
      <div class="filter-options" role="group" :aria-label="t.inbox.filterLabel">
        <button
          v-for="name in inboxFilters"
          :key="name"
          type="button"
          :aria-pressed="filter === name"
          @click="filter = name"
        >
          {{ t.inbox.filters[name] }}
          <span class="count" :class="{ needs: name === 'needs' && counts[name] }">{{ counts[name] }}</span>
        </button>
      </div>
      <input v-model="search" class="search" type="search" :placeholder="t.inbox.search" :aria-label="t.inbox.search" />
    </div>
    <ul class="chat-list" :aria-label="t.inbox.chats">
      <li v-for="item in items" :key="item.row.thread.id">
        <button
          class="chat-item"
          :class="{ unread: item.row.unread }"
          type="button"
          :aria-current="item.selected"
          @click="emit('select', item.row)"
        >
          <span class="title truncate">{{ item.row.thread.title }}</span>
          <time :datetime="item.timestamp">{{ item.time }}</time>
          <span v-if="item.snippet" class="snippet truncate">
            <b>{{ item.snippet.sender }}:</b> {{ item.snippet.body }}
          </span>
          <span v-if="item.hasFacts" class="facts inline-content">
            <span v-if="item.local" class="status" :class="item.local">{{ t.inbox.states[item.local] }}</span>
            <InboxDeliveryStatus v-else-if="item.status" :status="item.status" />
            <span v-if="item.row.unread" class="new">{{ t.inbox.unread(item.row.unread) }}</span>
            <span v-if="item.reference" class="reference truncate">{{ item.reference }}</span>
          </span>
        </button>
      </li>
      <li
        v-for="diagnostic in diagnostics"
        :key="diagnostic.entry + diagnostic.reason"
        class="diagnostic inline-content"
      >
        <span class="status invalid">{{ t.inbox.states.invalid }}</span>
        <span class="reference truncate" :title="diagnostic.entry">{{ diagnostic.entry }}</span>
      </li>
      <li v-if="empty" class="list-empty">{{ emptyLabel }}</li>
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

.filters {
  display: grid;
  gap: 8px;
  padding: 12px 12px 8px;
}

.filter-options {
  display: flex;
  flex-wrap: wrap;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow: clip;
}

.filter-options button {
  flex: auto;
  min-height: 28px;
  padding: 3px 6px;
  border: 0;
  color: var(--muted);
  background: transparent;
  white-space: nowrap;
  font: inherit;
  font-size: var(--text-s);
  cursor: pointer;
}

.filter-options button:hover {
  background: var(--hover);
}

.filter-options button[aria-pressed='true'] {
  color: var(--text);
  background: var(--selected);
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
  padding: 6px 8px;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  color: var(--text);
  background: var(--inset);
  font: inherit;
}

.search::placeholder {
  color: var(--muted);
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
  color: var(--hidden);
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

.snippet b,
.new {
  color: var(--text);
  font-weight: 600;
}

.reference {
  color: var(--hidden);
  font-family: var(--mono);
}

.status {
  flex: none;
  color: var(--muted);
  font-weight: 600;
}

.status.needs {
  color: var(--amber);
}

.status.invalid {
  color: var(--red);
}

.status::before {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-inline-end: 4px;
  border-radius: 50%;
  background: currentColor;
  content: '';
}

@container inbox (max-width: 760px) {
  .chat-pane {
    border-right: 0;
  }
}
</style>
