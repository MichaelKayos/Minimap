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
        <slot name="agents">
          <button class="button" type="button" @click="profileDialog = 'list'">
            {{ t.inbox.agents }} <span class="profile-count">({{ profileCount }})</span>
          </button>
        </slot>
      </template>
      <template #settings>
        <slot name="settings">
          <button class="button" type="button" @click="deliverySettings = true">{{ t.inbox.settings }}</button>
        </slot>
      </template>
      <template #new-chat>
        <slot name="new-chat">
          <button class="button" type="button" @click="newChat = true">
            <AppIcon name="plus" />{{ t.inbox.newChat }}
          </button>
        </slot>
      </template>
    </InboxToolbar>
    <div v-if="store.unavailable" class="empty" role="status">{{ t.inbox.unavailable }}</div>
    <div v-else-if="store.loaded && !store.rows.length && !diagnostics.length" class="empty">
      <slot name="empty-new-chat">
        <button class="button primary" type="button" @click="newChat = true">
          <AppIcon name="plus" />{{ t.inbox.newChat }}
        </button>
      </slot>
      <slot name="empty-new-agent">
        <button class="button" type="button" @click="profileDialog = 'new'">{{ t.inbox.newAgent }}</button>
      </slot>
    </div>
    <div v-else-if="store.loaded" class="inbox-body" :class="{ 'show-conversation': showConversation && selected }">
      <InboxThreadList
        v-model:filter="filter"
        v-model:search="search"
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
        :row="selected"
        :profiles="store.profiles"
        :details-open="showDetails"
        @back="back"
        @details="details"
      >
        <template #menu="scope">
          <slot name="menu" v-bind="scope"><InboxChatActions :key="scope.thread.id" :thread="scope.thread" /></slot>
        </template>
        <template #message-actions="scope">
          <slot name="message-actions" v-bind="scope">
            <InboxMessageDeliveries :message="scope.message" />
          </slot>
        </template>
        <template #timeline-end="scope">
          <slot name="timeline-end" v-bind="scope"><InboxLiveDelivery :thread="scope.thread" /></slot>
        </template>
        <template #footer="scope">
          <slot name="footer" v-bind="scope">
            <InboxChatActions
              v-if="scope.thread.lifecycle === 'archived'"
              :key="scope.thread.id"
              :thread="scope.thread"
              footer
            />
            <InboxComposer v-else :key="scope.thread.id" :thread="scope.thread" />
          </slot>
        </template>
      </InboxConversation>
      <div v-else class="conversation empty">{{ t.inbox.noSelection }}</div>
      <InboxThreadDetails v-if="selected && showDetails" :row="selected" :profiles="store.profiles" @close="details">
        <template #default="scope">
          <slot name="details" v-bind="scope"><InboxDeliveryLimits :thread="scope.thread" /></slot>
        </template>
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

  .inbox-body.show-conversation .chat-pane,
  .inbox-body:not(.show-conversation) .conversation {
    display: none;
  }
}
</style>
