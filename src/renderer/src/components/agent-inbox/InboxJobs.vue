<script setup lang="ts">
import { deliveryMetrics } from '../../../../shared/agent-inbox/delivery-metrics'
import { listExcerpts } from '../../preview/markdown-message'
import { ref, computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useInboxSearchKey } from '../../composables/use-inbox-search-key'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxStore } from '../../stores/inbox'
import { useInboxViewStore } from '../../stores/inbox-view'
import { useMessages } from '../../composables/use-i18n'
import { nameOf } from '../../agent-inbox/threads'
import InboxDataTable from './InboxDataTable.vue'
import type { JobSummary } from '../../../../shared/agent-inbox/jobs'
import type { Delivery } from '../../../../shared/agent-inbox/delivery'
import { api } from '../../app/api'
import { jobEntries } from '../../agent-inbox/jobs'
import InboxJobDialog from './InboxJobDialog.vue'
const emit = defineEmits<{ open: [threadId: string, messageId: string] }>()
const store = useInboxStore()
const memory = useInboxViewStore()
const delivery = useInboxDelivery()
const t = useMessages()
// Der Inspector zum Auswerten der Messpunkte gehört nur zur Entwicklungsumgebung.
const showMetricsExport = import.meta.env.DEV
const excerpt = listExcerpts()
const query = ref('')
const searchField = useTemplateRef('searchField')
const searchKey = useInboxSearchKey(searchField)
const status = ref('')
const order = computed(() => memory.preferences.order)
function name(id: string) {
  return nameOf(id, store.recipients, t.value.inbox.owner)
}
const jobs = shallowRef<JobSummary[]>([])
const failed = ref(false)
const selected = ref<string>()
let generation = 0
async function refresh() {
  const ticket = ++generation
  const result = await api.inboxJobs.list().catch(() => ({ reason: 'unavailable' }))
  if (ticket !== generation) return
  failed.value = 'reason' in result
  jobs.value = 'value' in result ? result.value : []
}
watch(() => [store.snapshot.revision, delivery.snapshot.revision], refresh, { immediate: true })

function changed(job: JobSummary) {
  generation++
  jobs.value = jobs.value.map((item) => (item.deliveryId === job.deliveryId ? job : item))
  selected.value = undefined
}

const rows = computed(() => {
  const byId = new Map<string, JobSummary[]>()
  for (const job of jobs.value) {
    const list = byId.get(job.messageId) ?? []
    list.push(job)
    byId.set(job.messageId, list)
  }
  return store.rows.flatMap(({ thread }) =>
    thread.messages.flatMap((message) => {
      if (!['assignment', 'question', 'handoff'].includes(message.kind)) return []
      const summaries = byId.get(message.id) ?? []
      const deliveries = delivery.byMessage.get(message.id) ?? []
      return jobEntries(message, summaries, deliveries).map((entry) => ({
        ...entry,
        thread,
        message,
        from: name(message.from),
        to: name(entry.recipient)
      }))
    })
  )
})

const active = computed(() => rows.value.find((item) => item.id === selected.value))
const states = computed(() => [...new Set(rows.value.map((item) => item.state))])
function label(key: Delivery['status'] | JobSummary['state']) {
  if (key === 'awaiting_approval' || key === 'canceled') return t.value.inbox.delivery.status[key]
  return t.value.inboxJobs.state[key]
}
const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  const hits = rows.value.filter(
    (item) =>
      (!status.value || item.state === status.value) &&
      [item.thread.title, item.message.body, item.from, item.to, item.job?.decision?.action.note ?? ''].some((field) =>
        field.toLowerCase().includes(q)
      )
  )
  return hits.sort((a, b) =>
    order.value === 'title' ? a.thread.title.localeCompare(b.thread.title) : b.updatedAt - a.updatedAt
  )
})
function exportMetrics() {
  const metrics = deliveryMetrics(delivery.snapshot, new Date().toISOString())
  if (!metrics) return
  const url = URL.createObjectURL(new Blob([JSON.stringify(metrics)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.download = 'Minimap-Delivery-' + metrics.capturedAt.replaceAll(':', '-') + '.json'
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function open(threadId: string, messageId: string) {
  selected.value = undefined
  emit('open', threadId, messageId)
}
</script>
<template>
  <div class="jobs">
    <div class="controls">
      <span class="search-field">
        <input
          ref="searchField"
          type="search"
          v-model="query"
          :placeholder="t.inboxJobs.search"
          :aria-label="t.inboxJobs.search"
          :aria-keyshortcuts="searchKey.shortcuts"
        />
        <kbd v-if="!query" class="key-hint field-key" aria-hidden="true">{{ searchKey.label }}</kbd>
      </span>
      <select v-model="status" :aria-label="t.inbox.filterLabel">
        <option value="">{{ t.inbox.filters.all }}</option>
        <option v-for="s in states" :key="s" :value="s">{{ label(s) }}</option>
      </select>
      <button
        v-if="showMetricsExport"
        class="button"
        type="button"
        :disabled="!delivery.loaded || !delivery.snapshot.journalAvailable"
        :title="delivery.snapshot.journalAvailable ? t.inboxJobs.exportHint : t.inboxJobs.noJournal"
        @click="exportMetrics"
      >
        {{ t.inboxJobs.exportMetrics }}
      </button>
    </div>
    <InboxDataTable>
      <thead>
        <tr>
          <th>
            <button
              :aria-label="t.inbox.view.sort"
              @click="memory.configure({ order: order === 'title' ? 'activity' : 'title' })"
            >
              {{ t.inbox.view.job }} ↕
            </button>
          </th>
          <th>{{ t.inbox.view.from }}</th>
          <th>{{ t.inbox.view.to }}</th>
          <th>{{ t.inbox.view.status }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="{ id, job, thread, message, from, to, state } in visible" :key="id">
          <td>
            <button @click="job ? (selected = id) : open(thread.id, message.id)">{{ thread.title }}</button
            ><small>{{ excerpt(message, message.body, t.files.writing.actions.image) }}</small>
          </td>
          <td>{{ from }}</td>
          <td>{{ to }}</td>
          <td><span class="state" :data-state="state">{{ label(state) }}</span></td>
        </tr>
      </tbody>
    </InboxDataTable>
    <InboxJobDialog
      v-if="active?.job"
      :key="active.id"
      :job="active.job"
      :message="active.message"
      :title="active.thread.title"
      :from="active.from"
      :to="active.to"
      :archived="active.thread.lifecycle === 'archived'"
      @changed="changed"
      @open="open"
      @close="selected = undefined"
      @refresh="refresh"
    />
    <p v-if="failed" role="alert">{{ t.inboxJobs.error.unavailable }}</p>
    <p v-else-if="!visible.length">{{ query || status ? t.inbox.noMatches : t.inbox.view.jobsEmpty }}</p>
  </div>
</template>
<style scoped>
.state {
  font-weight: 600;
  color: var(--muted);
}
.state::before {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  margin-right: 5px;
  content: '';
}
[data-state='running'],
[data-state='claimed'] {
  color: var(--blue);
}
[data-state='completed'] {
  color: var(--green);
}
[data-state='uncertain'],
[data-state='question'],
[data-state='awaiting_approval'] {
  color: var(--amber);
}
[data-state='failed'],
[data-state='declined'] {
  color: var(--red);
}
.jobs {
  overflow: auto;
  flex: 1;
  padding: 20px var(--page-inline);
}
.controls {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
input,
select {
  min-width: 0;
  max-width: 100%;
  font: inherit;
  padding-block: 8px;
  color: var(--text);
  background-color: var(--base);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}
.search-field {
  flex: 1 1 202px;
  max-width: min(100%, 260px);
}
input[type='search'] {
  width: 100%;
  padding-right: 64px;
}
@container inbox (max-width:560px) {
  .controls {
    gap: 6px;
    font-size: var(--text-m);
  }
  .controls .search-field {
    flex-basis: 174px;
  }

  .jobs {
    padding: 12px;
  }
}
</style>
