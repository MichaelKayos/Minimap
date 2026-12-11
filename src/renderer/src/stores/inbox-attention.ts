import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { inboxAttention, type InboxAttentionItem, type QuestionAction } from '../../../shared/agent-inbox/questions'
import { inbox as inboxContract } from '../../../shared/contract/inbox'
import { inboxRequest, inboxWriteRefusals } from '../agent-inbox/ipc'
import { api } from '../app/api'
import { useInboxStore } from './inbox'
import { useInboxDelivery } from './inbox-delivery'
import { useSessionsStore } from './sessions'
import { useViewStore } from './view'

export const useInboxAttentionStore = defineStore('inbox-attention', () => {
  const inbox = useInboxStore()
  const sessions = useSessionsStore()
  const view = useViewStore()
  const delivery = useInboxDelivery()
  const target = shallowRef<InboxAttentionItem>()
  const items = computed(() => inboxAttention(inbox.snapshot, delivery.snapshot))
  const total = computed(
    () =>
      items.value.length +
      new Set(
        sessions.sessions?.filter(({ archived, status }) => !archived && status === 'needs-you').map(({ id }) => id)
      ).size
  )

  async function visit(item: InboxAttentionItem): Promise<void> {
    if (await view.navigate({ type: 'page', kind: 'inbox' })) target.value = item
  }

  function acknowledge(item: InboxAttentionItem): void {
    if (target.value === item) target.value = undefined
  }

  function act(command: QuestionAction) {
    return inboxRequest(inboxContract.answerQuestion.input, command, api.inbox.answerQuestion, inboxWriteRefusals)
  }

  return { items, total, target, visit, acknowledge, act }
})
