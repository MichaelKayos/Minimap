import { computed, nextTick, ref, watch, type Ref } from 'vue'
import { type InboxFilter } from '../agent-inbox/threads'
import { inboxLists, type ListRow } from '../agent-inbox/lists'
import { currentLocale } from './use-i18n'
import { useInboxDeferrals, useInboxSearch } from '../stores/inbox-deferrals'
import { useInboxStore } from '../stores/inbox'
import { useInboxViewStore } from '../stores/inbox-view'
import { useInboxAttentionStore } from '../stores/inbox-attention'
import { useInboxAgents } from '../stores/inbox-agents'
import { useInboxDelivery } from '../stores/inbox-delivery'
import type { InboxPreferences } from '../../../shared/agent-inbox/view-memory'

interface Conversation {
  focusHeading(): void
  focusMessage(id: string): Promise<void>
  end(): void
}

export function useInboxNavigation(root: Ref<HTMLElement | null>, conversation: Ref<Conversation | null>) {
  const inbox = useInboxStore()
  const memory = useInboxViewStore()
  const attention = useInboxAttentionStore()
  const delivery = useInboxDelivery()
  const agents = useInboxAgents()
  const search = useInboxSearch()
  const reminders = useInboxDeferrals()
  const ready = computed(() => inbox.loaded && memory.ready && reminders.ready)
  const state = computed(() => memory.preferences)
  const lists = computed(() =>
    inboxLists(
      inbox.rows,
      attention.items,
      delivery.snapshot.deliveries,
      delivery.snapshot.pausedThreads,
      memory.pinned,
      attention.deferred,
      agents.agents
    )
  )
  const filter = computed<InboxFilter>(() => state.value.filter ?? (lists.value.needs.length ? 'needs' : 'all'))
  const query = computed(() => state.value.search.trim().toLocaleLowerCase(currentLocale()))
  watch(
    [
      query,
      ready,
      () => inbox.snapshot.revision,
      () => delivery.snapshot.revision,
      () => reminders.entries,
      () => memory.state.seen
    ],
    ([value, loaded]) => {
      if (loaded) void search.run(value)
    },
    { immediate: true }
  )
  const byId = computed(() => new Map(inbox.rows.map((row) => [row.thread.id, row])))
  const results = computed<ListRow[]>(() => {
    if (!query.value) return lists.value[filter.value]
    return search.hits.flatMap((hit) => {
      const row = byId.value.get(hit.threadId)
      if (!row) return []
      const latest = hit.messageId ? row.thread.messages.find((m) => m.id === hit.messageId) : row.latest
      return [
        {
          ...row,
          latest,
          key: 'hit:' + (hit.messageId ?? hit.threadId),
          excerpt: hit.excerpt,
          ...(hit.messageId ? { target: hit.messageId } : {})
        }
      ]
    })
  })
  const visible = computed(() => {
    const label = state.value.label
    if (!label) return results.value
    return results.value.filter((row) => memory.state.labels?.[row.thread.id]?.some((item) => item.name === label))
  })
  const selection = computed(() => {
    const { selected, action } = state.value
    const exact = visible.value.find((row) => row.key === (action ?? selected))
    if (exact) return exact
    const previous = inbox.rows.find((row) => row.thread.id === selected)
    if (
      previous &&
      !state.value.label &&
      !query.value &&
      (previous.thread.lifecycle === 'archived') === (filter.value === 'archive')
    )
      return { ...previous, key: selected! }
    return visible.value[0]
  })
  const diagnostics = computed(() =>
    filter.value === 'all'
      ? inbox.snapshot.diagnostics.filter(
          ({ kind, entry }) => kind !== 'profile' && entry.toLocaleLowerCase(currentLocale()).includes(query.value)
        )
      : []
  )
  const newChat = ref(false)
  function created(id: string) {
    memory.configure({
      tab: 'messages',
      filter: 'all',
      label: undefined,
      search: '',
      selected: id,
      action: null,
      conversation: true,
      details: false
    })
    newChat.value = false
  }
  function changeFilter(next: InboxFilter, search = '') {
    memory.configure({
      filter: next,
      label: search ? state.value.label : undefined,
      search,
      selected: null,
      action: null,
      conversation: false,
      details: false,
      listTop: 0
    })
    void nextTick(() => {
      const list = root.value?.querySelector('.chat-list')
      if (list) list.scrollTop = 0
    })
  }
  function switchTab(tab: InboxPreferences['tab']) {
    memory.configure({ tab })
  }
  async function select(row: ListRow) {
    const same = state.value.selected === row.thread.id
    memory.configure({
      tab: 'messages',
      selected: row.thread.id,
      action: row.target ? row.key : null,
      conversation: true,
      details: same && state.value.details
    })
    await nextTick()
    if (row.target) await conversation.value?.focusMessage(row.target)
    else if ((root.value?.clientWidth ?? 0) < 800) conversation.value?.focusHeading()
  }
  async function back() {
    memory.configure({ details: false, conversation: false })
    await nextTick()
    const current = root.value?.querySelector<HTMLElement>('.chat-item[aria-current="true"]')
    const search = root.value?.querySelector<HTMLElement>('.search')
    ;(current ?? search)?.focus({ preventScroll: true })
  }
  async function details() {
    memory.configure({ details: !state.value.details })
    await nextTick()
    const selector = state.value.details ? '.thread-details button' : '.conversation button[aria-expanded]'
    root.value?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })
  }
  watch(
    [ready, () => attention.target, () => inbox.rows],
    async ([loaded, target, rows]) => {
      if (!loaded) return
      if (target) {
        const row = rows.find(({ thread }) => thread.id === target.threadId)
        if (!row?.thread.messages.some((m) => m.id === target.messageId)) return
        attention.acknowledge(target)
        memory.configure({
          tab: 'messages',
          filter: 'needs',
          label: undefined,
          search: '',
          action: target.id,
          selected: target.threadId,
          conversation: true,
          details: false
        })
        await nextTick()
        await conversation.value?.focusMessage(target.messageId)
      } else if (!state.value.filter) {
        memory.configure({ filter: filter.value })
      }
    },
    { immediate: true }
  )
  return {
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
  }
}
