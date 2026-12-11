import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { InboxTranscriptResult } from '../../../shared/contract/inbox'
import {
  defaultDeliverySettings,
  type Delivery,
  type DeliveryCommandResult,
  type DeliveryControl,
  type DeliveryProvider,
  type DeliverySettings,
  type DeliverySnapshot
} from '../../../shared/agent-inbox/delivery'
import { followValue } from '../../../shared/contract/follow-value'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'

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
    return api.inbox.controlDelivery(command).catch(() => ({ reason: 'unavailable' }))
  }

  function configure(settings: DeliverySettings): Promise<DeliveryCommandResult> {
    return api.inbox.configureDelivery({ settings }).catch(() => ({ reason: 'unavailable' }))
  }

  function pauseThread(threadId: string, paused: boolean): Promise<DeliveryCommandResult> {
    return api.inbox.pauseThread({ threadId, paused }).catch(() => ({ reason: 'unavailable' }))
  }

  function probeProvider(): Promise<DeliveryProvider> {
    return api.inbox.deliveryProvider().catch(() => ({ authStatus: 'unknown' }))
  }

  function transcript(id: SessionId): Promise<InboxTranscriptResult> {
    return api.inbox.transcript(id).catch(() => ({ reason: 'unavailable' }))
  }

  return { snapshot, byThread, byMessage, follow, control, configure, pauseThread, probeProvider, transcript }
})
