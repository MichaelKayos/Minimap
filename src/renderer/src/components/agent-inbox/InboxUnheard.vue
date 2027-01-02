<script setup lang="ts">
/**
 * Eine liegen gebliebene Nachricht (remote-control/504): Zu ihr entsteht von selbst kein Auftrag mehr, etwa nach einem
 * Neustart. Sie sagt es und beginnt auf den Klick, mit denselben Worten wie am Handy.
 */
import { computed, ref } from 'vue'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import { unheardBy } from '../../../../shared/agent-inbox/unheard'
import { nameOf } from '../../agent-inbox/threads'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxStore } from '../../stores/inbox'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'

const props = defineProps<{ message: InboxMessage }>()
const delivery = useInboxDelivery()
const inbox = useInboxStore()
const t = useMessages()
const starting = ref(false)
const failed = ref(false)

/** Angehalten oder ohne Journal beginnt nichts; dann sagt das die Inbox selbst. */
const waiting = computed(() => {
  const { journalAvailable, settings, deliveries, pausedThreads } = delivery.snapshot
  if (!journalAvailable || settings.paused || pausedThreads.includes(props.message.threadId)) return []
  return unheardBy(inbox.snapshot, props.message.id, deliveries)
})
const names = computed(() =>
  waiting.value.map((address) => nameOf(address, inbox.recipients, t.value.inbox.owner)).join(', ')
)

async function start(): Promise<void> {
  if (starting.value) return
  starting.value = true
  failed.value = false
  failed.value = 'reason' in (await delivery.control({ id: props.message.id, action: 'run' }))
  starting.value = false
}
</script>

<template>
  <p v-if="waiting.length" class="unheard">
    {{ t.inbox.recipients(names) }}
    <InboxDeliveryStatus status="awaiting_approval" :word="t.inbox.delivery.unheard.state" />
    <button type="button" class="button small" :disabled="starting" @click="start">
      {{ t.inbox.delivery.unheard.start }}
    </button>
    <span v-if="failed" role="alert">{{ t.inbox.delivery.commandFailed }}</span>
  </p>
</template>

<style scoped>
.unheard {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 8px;
  align-items: center;
  margin: 8px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
