<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { matchesFilter, nameOf, type InboxFilter, type InboxRow } from '../../agent-inbox/threads'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useInboxReferences } from '../../composables/use-inbox-references'
import { useInboxAttentionStore } from '../../stores/inbox-attention'
import { useInboxStore } from '../../stores/inbox'
import AppIcon from '../ui/AppIcon.vue'
import InboxDeliveryLimits from './InboxDeliveryLimits.vue'
import InboxDeliverySettings from './InboxDeliverySettings.vue'
import InboxLiveDelivery from './InboxLiveDelivery.vue'
import InboxMessageDeliveries from './InboxMessageDeliveries.vue'
import InboxConversation from './InboxConversation.vue'
import InboxChatActions from './InboxChatActions.vue'
import InboxComposer from './InboxComposer.vue'
import InboxNewChat from './InboxNewChat.vue'
import InboxProfileDialogs from './InboxProfileDialogs.vue'
import InboxThreadDetails from './InboxThreadDetails.vue'
import InboxThreadList from './InboxThreadList.vue'
import InboxToolbar from './InboxToolbar.vue'
import './inbox-view.css'

const store = useInboxStore()
const attention = useInboxAttentionStore()
const t = useMessages()
const references = useInboxReferences()
const filter = ref<InboxFilter>('all')
const search = ref('')
const selectedId = ref<string>()
const newChat = ref(false)
const deliverySettings = ref(false)
const showConversation = ref(false)
const showDetails = ref(false)
const profileDialog = ref<'list' | 'new'>()
const root = useTemplateRef('root')
const conversation = useTemplateRef('conversation')

const profileCount = computed(
  () => store.profiles.length + store.snapshot.diagnostics.filter(({ kind }) => kind === 'profile').length
)

const rowsWithAttention = computed(() => {
  const counts = new Map<string, number>()
  for (const { threadId } of attention.items) counts.set(threadId, (counts.get(threadId) ?? 0) + 1)
  return store.rows.map((row) => ({ ...row, attention: counts.get(row.thread.id) ?? 0 }))
})

const counts = computed(() => ({
  all: store.openCount,
  needs: attention.items.length,
  unread: store.rows.filter((row) => matchesFilter(row, 'unread')).length,
  archive: store.rows.filter((row) => matchesFilter(row, 'archive')).length
}))

function matchesSearch({ thread }: InboxRow): boolean {
  const locale = currentLocale()
  const query = search.value.toLocaleLowerCase(locale).trim()
  if (!query) return true
  const fields = [
    thread.title,
    ...thread.participants.map((id) => nameOf(id, store.profiles, t.value.inbox.owner)),
    ...thread.references.map(references.searchLabel),
    ...thread.messages.flatMap(({ references: links }) => links.map(references.searchLabel))
  ]
  return fields.some((field) => field.toLocaleLowerCase(locale).includes(query))
}

const visible = computed(() =>
  rowsWithAttention.value.filter((row) => matchesFilter(row, filter.value) && matchesSearch(row))
)
const selected = computed(() => {
  const pinned = rowsWithAttention.value.find(({ thread }) => thread.id === selectedId.value)
  if (pinned && (pinned.thread.lifecycle === 'archived') === (filter.value === 'archive')) return pinned
  return visible.value[0]
})
const diagnostics = computed(() => {
  if (filter.value !== 'all') return []
  const query = search.value.trim().toLocaleLowerCase(currentLocale())
  return store.snapshot.diagnostics.filter(
    ({ kind, entry }) => kind !== 'profile' && entry.toLocaleLowerCase(currentLocale()).includes(query)
  )
})

const empty = computed(() => store.loaded && !store.rows.length && !diagnostics.value.length)
const detailRow = computed(() => (showDetails.value ? selected.value : undefined))
const narrowShowsConversation = computed(() => showConversation.value && Boolean(selected.value))

function created(id: string): void {
  filter.value = 'all'
  search.value = ''
  selectedId.value = id
  showConversation.value = true
  showDetails.value = false
  newChat.value = false
}

async function select(row: InboxRow): Promise<void> {
  const focusConversation = root.value?.clientWidth !== undefined && root.value.clientWidth <= 760
  if (selectedId.value !== row.thread.id) showDetails.value = false
  selectedId.value = row.thread.id
  showConversation.value = true
  store.markRead(row.thread)
  if (focusConversation) {
    await nextTick()
    conversation.value?.focusHeading()
  }
}

async function back(): Promise<void> {
  showDetails.value = false
  showConversation.value = false
  await nextTick()
  const current = root.value?.querySelector<HTMLElement>('.chat-item[aria-current="true"]')
  const search = root.value?.querySelector<HTMLElement>('.search')
  const target = current ?? search
  target?.focus({ preventScroll: true })
}

async function details(): Promise<void> {
  showDetails.value = !showDetails.value
  await nextTick()
  const selector = showDetails.value ? '.thread-details button' : '.conversation button[aria-expanded]'
  root.value?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
}

onMounted(() => {
  if (!attention.target) root.value?.querySelector('h1')?.focus({ preventScroll: true })
})

watch(
  () => [attention.target, store.rows] as const,
  async ([target, rows]) => {
    if (!target) return
    const row = rows.find(({ thread }) => thread.id === target.threadId)
    if (!row?.thread.messages.some(({ id }) => id === target.messageId)) return
    attention.acknowledge(target)
    filter.value = 'needs'
    search.value = ''
    await select(row)
    await nextTick()
    await conversation.value?.focusMessage(target.messageId)
  },
  { immediate: true }
)
</script>

<template>
  <div ref="root" class="inbox">
    <InboxToolbar :has-chats="store.rows.length > 0" :profile-count="profileCount">
      <template #agents>
        <button class="button" type="button" @click="profileDialog = 'list'">
          {{ t.inbox.agents }} <span class="profile-count">({{ profileCount }})</span>
        </button>
      </template>
      <template #settings>
        <button class="button" type="button" @click="deliverySettings = true">{{ t.inbox.settings }}</button>
      </template>
      <template #new-chat>
        <button class="button" type="button" @click="newChat = true">
          <AppIcon name="plus" />{{ t.inbox.newChat }}
        </button>
      </template>
    </InboxToolbar>
    <div v-if="store.unavailable" class="empty" role="status">{{ t.inbox.unavailable }}</div>
    <div v-else-if="empty" class="empty">
      <button class="button primary" type="button" @click="newChat = true">
        <AppIcon name="plus" />{{ t.inbox.newChat }}
      </button>
      <button class="button" type="button" @click="profileDialog = 'new'">{{ t.inbox.newAgent }}</button>
    </div>
    <div v-else-if="store.loaded" class="inbox-body">
      <InboxThreadList
        v-model:filter="filter"
        v-model:search="search"
        :class="{ 'narrow-hidden': narrowShowsConversation }"
        :rows="visible"
        :profiles="store.profiles"
        :counts="counts"
        :selected-id="selected?.thread.id"
        :diagnostics="diagnostics"
        @select="select"
      />
      <InboxConversation
        v-if="selected"
        ref="conversation"
        :class="{ 'narrow-hidden': !narrowShowsConversation }"
        :row="selected"
        :profiles="store.profiles"
        :details-open="showDetails"
        @back="back"
        @details="details"
      >
        <template #menu="{ thread }"><InboxChatActions :key="thread.id" :thread="thread" /></template>
        <template #message-actions="{ message }"><InboxMessageDeliveries :message="message" /></template>
        <template #timeline-end="{ thread }"><InboxLiveDelivery :thread="thread" /></template>
        <template #footer="{ thread }">
          <InboxChatActions v-if="thread.lifecycle === 'archived'" :key="thread.id" :thread="thread" footer />
          <InboxComposer v-else :key="thread.id" :thread="thread" />
        </template>
      </InboxConversation>
      <div v-else class="conversation empty narrow-hidden">{{ t.inbox.noSelection }}</div>
      <InboxThreadDetails v-if="detailRow" :row="detailRow" :profiles="store.profiles" @close="details">
        <template #default="{ thread }"><InboxDeliveryLimits :thread="thread" /></template>
      </InboxThreadDetails>
    </div>
    <InboxDeliverySettings v-if="deliverySettings" @close="deliverySettings = false" />
    <InboxNewChat v-if="newChat" @close="newChat = false" @created="created" />
    <InboxProfileDialogs v-if="profileDialog" :initial="profileDialog" @close="profileDialog = undefined" />
  </div>
</template>

<style scoped>
.profile-count {
  color: var(--muted);
}

.inbox {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  container: inbox / inline-size;
}

.inbox-body {
  position: relative;
  display: grid;
  grid-template-columns: minmax(250px, 330px) minmax(0, 1fr) auto;
  flex: 1;
  min-height: 0;
}

.empty {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 0;
  padding: 24px;
  color: var(--muted);
}

@container inbox (max-width: 760px) {
  .inbox-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .narrow-hidden {
    display: none;
  }
}
</style>
