<script setup lang="ts">
/**
 * Eine liegen gebliebene Nachricht (remote-control/504): Zu ihr entsteht von selbst kein Auftrag mehr, etwa nach einem
 * Neustart. Sie sagt es und beginnt auf den Klick, mit denselben Worten wie am Handy.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import { nameOf } from '../../agent-inbox/threads'
import { announce } from '../../composables/use-announcer'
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
const line = useTemplateRef('line')

/** Angehalten oder ohne Journal beginnt nichts; dann sagt das die Inbox selbst. */
const waiting = computed(() => {
  const { journalAvailable, settings, pausedThreads, pausedAgents, unheard } = delivery.snapshot
  if (!journalAvailable || settings.paused || pausedThreads.includes(props.message.threadId)) return []
  const recipients = unheard?.find(({ messageId }) => messageId === props.message.id)?.recipients ?? []
  return recipients.every((id) => pausedAgents?.includes(id)) ? [] : recipients.map((id) => `agent:${id}`)
})
const names = computed(() =>
  waiting.value.map((address) => nameOf(address, inbox.recipients, t.value.inbox.owner)).join(', ')
)

// Mit dem Start geht der Knopf: Der Fokus bleibt an der Nachricht, und der Live-Bereich sagt den neuen Stand.
watch(waiting, async (now) => {
  if (now.length) return
  const focused = document.activeElement
  const message = line.value?.contains(focused) && focused?.closest<HTMLElement>('[data-inbox-message]')
  if (starting.value || message) announce(t.value.inbox.delivery.status.queued)
  await nextTick()
  if (message) message.focus({ preventScroll: true })
})

async function start(): Promise<void> {
  if (starting.value) return
  starting.value = true
  failed.value = false
  failed.value = 'reason' in (await delivery.control({ id: props.message.id, action: 'run' }))
  starting.value = false
}
</script>

<template>
  <p v-if="waiting.length" ref="line" class="unheard">
    {{ t.inbox.recipients(names) }}
    <InboxDeliveryStatus status="awaiting_approval" :word="t.inbox.delivery.unheard.state" />
    <button type="button" class="button small" :aria-disabled="starting" @click="start">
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
