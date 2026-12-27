<script setup lang="ts">
import { watch, computed, nextTick, onMounted, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useInboxNavigation } from '../../composables/use-inbox-navigation'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { inboxMoves } from '../../agent-inbox/inbox-moves'
import { useInboxChatOpen } from '../../composables/use-inbox-chat-open'
import { useInboxChatOpenStore } from '../../stores/inbox-chat-open'
import { useInboxStore } from '../../stores/inbox'
import { useInboxViewStore } from '../../stores/inbox-view'
import AppIcon from '../ui/AppIcon.vue'
import InboxRoleNotice from './InboxRoleNotice.vue'
import InboxJobs from './InboxJobs.vue'
import type { InboxGrant } from '../../../../shared/agent-inbox/access'
import InboxDirectory from './InboxDirectory.vue'
import InboxDeliveryLimits from './InboxDeliveryLimits.vue'
import InboxReadingPane from './InboxReadingPane.vue'
import InboxNewChat from './InboxNewChat.vue'
import InboxProfileDialogs from './InboxProfileDialogs.vue'
import InboxThreadDetails from './InboxThreadDetails.vue'
import InboxThreadList from './InboxThreadList.vue'
import InboxOverview from './InboxOverview.vue'
import InboxToolbar from './InboxToolbar.vue'
import './inbox-view.css'

const store = useInboxStore()
const memory = useInboxViewStore()
const t = useMessages()
const root = useTemplateRef('root')
const conversation = useTemplateRef('conversation')
const {
  ready,
  state,
  filter,
  selection,
  lists,
  visible,
  diagnostics,
  newChat,
  created,
  changeFilter,
  switchTab,
  select,
  back,
  details
} = useInboxNavigation(root, conversation)
useInboxChatOpen(ready, visible, conversation)
const chatOpen = useInboxChatOpenStore()
const profileDialog = ref<'list' | 'new'>()
const editId = ref<string>()
const grant = ref<InboxGrant>()
const recipient = ref<string>()
function promote(entry: InboxGrant) {
  grant.value = entry
  profileDialog.value = 'new'
}
function writeTo(actor: string) {
  recipient.value = actor
  newChat.value = true
}
function clearChat() {
  recipient.value = undefined
  newChat.value = false
}
const actions = useSidebarActions()
/** Rollen und Zugriffe prüfen: Inbox › Kommunikation auf der Seite Einstellungen (app-rahmen/87). */
function showRights() {
  void actions.settings('inbox-communication')
}
const slow = ref(false)
const detailRow = computed(() => (state.value.details ? selection.value : undefined))
const empty = computed(() => !store.rows.length && !diagnostics.value.length)
const action = computed(() => {
  const tab = state.value.tab
  if (tab === 'agents') return t.value.inbox.newAgent
  if (tab === 'jobs' && store.recipients.length) return t.value.inbox.view.newJob
  if (tab === 'messages' && !empty.value && store.recipients.length) return t.value.inbox.newChat
  return undefined
})
function profile(id?: string) {
  editId.value = id
  profileDialog.value = id ? 'list' : 'new'
}
function create() {
  if (state.value.tab === 'agents' || !store.recipients.length) profile()
  else newChat.value = true
}
const startup = computed(() => {
  if (store.unavailable) return t.value.inbox.unavailable
  if (!ready.value) return slow.value ? t.value.inbox.view.loading : ''
  return undefined
})
const showOverview = computed(() => ready.value && state.value.tab === 'messages')
const actionLabel = computed(() => (ready.value ? action.value : undefined))
const createLabel = computed(() => (store.recipients.length ? t.value.inbox.newChat : t.value.inbox.newAgent))
const hideList = computed(() => state.value.conversation && !!selection.value)
const selectedId = computed(() => selection.value?.key)
const { openJob, keydown } = inboxMoves(
  {
    root: () => root.value,
    ready: () => ready.value,
    tab: () => state.value.tab,
    filter: () => filter.value,
    rows: () => store.rows,
    needs: () => lists.value.needs,
    visible: () => visible.value,
    selected: () => selection.value?.key
  },
  {
    configure: (change) => memory.configure(change),
    changeFilter: (next) => changeFilter(next),
    select: (row) => select(row),
    back: () => back(),
    end: () => conversation.value?.end(),
    create: () => create(),
    rendered: () => nextTick()
  }
)
watch(
  ready,
  (loaded) => {
    if (loaded && memory.state.archiveDays) void memory.archiveInactive(selection.value?.thread.id ?? null)
  },
  { immediate: true }
)
let delay: ReturnType<typeof setTimeout> | undefined
onMounted(() => {
  delay = setTimeout(() => {
    slow.value = true
  }, 300)
  if (!chatOpen.request) root.value?.querySelector('h1')?.focus({ preventScroll: true })
})
onBeforeUnmount(() => clearTimeout(delay))
</script>
<template>
  <div
    ref="root"
    class="inbox"
    @keydown="keydown"
    :style="{ '--list-width': state.width + 'px', '--detail-width': state.detailWidth + 'px' }"
  >
    <InboxToolbar
      :ready="ready"
      :current="state.tab"
      :action="actionLabel"
      @tab="switchTab"
      @create="create"
      @settings="actions.settings('inbox-messages')"
    />
    <InboxRoleNotice @review="showRights" />
    <InboxOverview v-if="showOverview" :lists="lists" @choose="changeFilter" />
    <p v-if="memory.failed" class="problem" role="status">{{ t.inbox.view.saveFailed }}</p>
    <div v-if="startup !== undefined" class="empty" role="status">{{ startup }}</div>
    <InboxJobs v-else-if="state.tab === 'jobs'" @open="openJob" />
    <InboxDirectory
      v-else-if="state.tab === 'agents'"
      @rights="showRights"
      @promote="promote"
      @manage="profileDialog = 'list'"
      @edit="profile"
      @write="writeTo"
    />
    <div v-else-if="empty" class="empty">
      <button class="button primary" @click="create"><AppIcon name="plus" />{{ createLabel }}</button>
    </div>
    <div v-else class="inbox-body">
      <InboxThreadList
        :filter="filter"
        :search="state.search"
        :lists="lists"
        :class="{ 'narrow-hidden': hideList }"
        :rows="visible"
        :profiles="store.recipients"
        :selected-id="selectedId"
        :diagnostics="diagnostics"
        @select="select"
        @update:filter="changeFilter"
        @update:search="changeFilter(filter, $event)"
      />
      <InboxReadingPane
        v-if="selection"
        ref="conversation"
        :class="{ 'narrow-hidden': !state.conversation }"
        :row="selection"
        :profiles="store.recipients"
        :details-open="state.details"
        @back="back"
        @details="details"
      />
      <div v-else class="conversation empty narrow-hidden">{{ t.inbox.noSelection }}</div>
      <InboxThreadDetails v-if="detailRow" :row="detailRow" :profiles="store.recipients" @close="details">
        <template #default="{ thread }"
          ><InboxDeliveryLimits :key="thread.id" :thread="thread" @open="openJob"
        /></template>
      </InboxThreadDetails>
    </div>

    <InboxNewChat
      v-if="newChat"
      :assignment="state.tab === 'jobs'"
      :recipient="recipient"
      @close="clearChat"
      @created="
        (id) => {
          clearChat()
          created(id)
        }
      "
    />
    <InboxProfileDialogs
      v-if="profileDialog"
      :initial="profileDialog"
      :edit-id="editId"
      :grant="grant"
      @close="
        profileDialog = undefined;
        grant = undefined;
        editId = undefined
      "
    />
  </div>
</template>

<style scoped>
.problem {
  color: var(--red);
  padding-inline: var(--page-inline);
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
  grid-template-columns: var(--list-width) minmax(0, 1fr) auto;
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

@container inbox (max-width: 799px) {
  .inbox-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .narrow-hidden {
    display: none;
  }
}
</style>
