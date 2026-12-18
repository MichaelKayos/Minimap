import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { inboxAttention, type InboxAttentionItem, type QuestionAction } from '../../../shared/agent-inbox/questions'
import { inbox as inboxContract } from '../../../shared/contract/inbox'
import { attentionTotal } from '../frame/ribbon-counts'
import { inboxRequest, inboxWriteRefusals } from '../agent-inbox/ipc'
import { api } from '../app/api'
import type { DeferCommand } from '../../../shared/agent-inbox/inbox-search'
import { useInboxDeferrals } from './inbox-deferrals'
import { useInboxStore } from './inbox'
import { useInboxDelivery } from './inbox-delivery'
import { useSessionsStore } from './sessions'
import { useViewStore } from './view'

export const useInboxAttentionStore = defineStore('inbox-attention', () => {
  const inbox = useInboxStore()
  const sessions = useSessionsStore()
  const view = useViewStore()
  const delivery = useInboxDelivery()
  const continueReview = shallowRef(false)
  const target = shallowRef<InboxAttentionItem>()
  const reminders = useInboxDeferrals()
  const items = computed(() => inboxAttention(inbox.snapshot, delivery.snapshot, reminders.entries))
  const deferred = computed(() => inboxAttention(inbox.snapshot).filter((item) => !!reminders.entries[item.messageId]))
  async function defer(command: DeferCommand) {
    try {
      return await api.inbox.defer(command)
    } catch {
      return false
    }
  }
  // Die Summe der Zahlen im Ribbon: eine Zählregel für beide (app-rahmen/69, `frame/ribbon-counts.ts`).
  const total = computed(() => attentionTotal({ sessions: sessions.sessions, inboxNeeds: items.value.length }))

  async function visit(item: InboxAttentionItem): Promise<void> {
    if (await view.navigate({ type: 'page', kind: 'inbox' })) target.value = item
  }

  function nextAction(messageId: string) {
    const current = items.value.findIndex((item) => item.messageId === messageId)
    const next = items.value[current + 1] ?? items.value.find((item) => item.messageId !== messageId)
    if (next) target.value = next
  }

  function acknowledge(item: InboxAttentionItem): void {
    if (target.value === item) target.value = undefined
  }

  function act(command: QuestionAction) {
    return inboxRequest(inboxContract.answerQuestion.input, command, api.inbox.answerQuestion, inboxWriteRefusals)
  }

  return { continueReview, nextAction, items, total, target, visit, acknowledge, act, deferred, defer }
})
