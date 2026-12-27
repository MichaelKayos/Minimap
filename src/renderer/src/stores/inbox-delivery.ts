import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { inbox, type InboxTranscriptResult } from '../../../shared/contract/inbox'
import {
  defaultDeliverySettings,
  type Delivery,
  type ManageChain,
  type DeliveryCommandResult,
  type DeliveryControl,
  type DeliverySettings,
  type DeliverySnapshot
} from '../../../shared/agent-inbox/delivery'
import { followValue } from '../../../shared/contract/follow-value'
import { inboxRequest } from '../agent-inbox/ipc'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'

const deliveryRefusals = {
  invalid: { reason: 'invalid-transition' },
  failed: { reason: 'unavailable' }
} as const

const empty: DeliverySnapshot = {
  revision: 0,
  deliveries: [],
  settings: defaultDeliverySettings,
  pausedThreads: [],
  authStatus: 'unknown',
  journalAvailable: false
}

function groupBy(deliveries: Delivery[], key: 'threadId' | 'messageId'): Map<string, Delivery[]> {
  const groups = new Map<string, Delivery[]>()
  for (const delivery of deliveries) {
    const group = groups.get(delivery[key])
    if (group) group.push(delivery)
    else groups.set(delivery[key], [delivery])
  }
  return groups
}

export const useInboxDelivery = defineStore('inbox-delivery', () => {
  const snapshot = shallowRef<DeliverySnapshot>(empty)
  /** Ob ein Stand des Hauptprozesses da ist; bis dahin gelten die Vorgaben nur als Platzhalter. */
  const loaded = computed(() => snapshot.value !== empty)
  const byThread = computed(() => groupBy(snapshot.value.deliveries, 'threadId'))
  const byMessage = computed(() => groupBy(snapshot.value.deliveries, 'messageId'))
  const follow = followOnce(() => {
    snapshot.value = empty
    return [
      followValue(
        api.inbox.onDeliveriesChanged,
        api.inbox.deliveries,
        (value) => {
          snapshot.value = value
        },
        { revision: (value) => value.revision }
      )
    ]
  })

  function control(command: DeliveryControl): Promise<DeliveryCommandResult> {
    return inboxRequest(inbox.controlDelivery.input, command, api.inbox.controlDelivery, deliveryRefusals)
  }

  function configure(settings: DeliverySettings): Promise<DeliveryCommandResult> {
    return inboxRequest(inbox.configureDelivery.input, { settings }, api.inbox.configureDelivery, deliveryRefusals)
  }

  function manage(command: ManageChain): Promise<DeliveryCommandResult> {
    return inboxRequest(inbox.manageChain.input, command, api.inbox.manageChain, deliveryRefusals)
  }
  function pauseThread(threadId: string, paused: boolean): Promise<DeliveryCommandResult> {
    return inboxRequest(inbox.pauseThread.input, { threadId, paused }, api.inbox.pauseThread, deliveryRefusals)
  }

  function transcript(id: SessionId): Promise<InboxTranscriptResult> {
    return api.inbox.transcript(id).catch(() => ({ reason: 'unavailable' }))
  }

  return { snapshot, loaded, byThread, byMessage, follow, control, manage, configure, pauseThread, transcript }
})
