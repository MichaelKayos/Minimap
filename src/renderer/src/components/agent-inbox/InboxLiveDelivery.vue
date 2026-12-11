<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { currentChainId, isChainLimit } from '../../agent-inbox/delivery-state'
import { nameOf, type InboxThread } from '../../agent-inbox/threads'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxStore } from '../../stores/inbox'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'

const props = defineProps<{ thread: InboxThread }>()
const t = useMessages()
const delivery = useInboxDelivery()
const inbox = useInboxStore()
const live = useTemplateRef('live')
const rows = computed(() => delivery.byThread.get(props.thread.id) ?? [])
const running = computed(() => rows.value.filter(({ status }) => status === 'running'))
const halted = computed(() => {
  const id = currentChainId(props.thread)
  return rows.value.find(
    ({ messageId, status, reason }) =>
      status === 'blocked' &&
      isChainLimit(reason) &&
      props.thread.messages.some((message) => message.id === messageId && message.correlationId === id)
  )
})
const chain = computed(() =>
  delivery.snapshot.chains?.find(({ correlationId }) => correlationId === currentChainId(props.thread))
)
// Nur wer am Ende liest, folgt mit dem Scrollbereich dem wachsenden Text.
watch(running, async () => {
  const timeline = live.value?.parentElement
  if (!timeline || timeline.scrollHeight - timeline.scrollTop - timeline.clientHeight >= 40) return
  await nextTick()
  timeline.scrollTop = timeline.scrollHeight
})
</script>

<template>
  <div ref="live">
    <article v-for="row in running" :key="row.id" class="live-answer">
      <header>
        <strong>{{ nameOf('agent:' + row.recipient, inbox.profiles, t.inbox.owner) }}</strong>
        <span>{{ t.inbox.kinds.response }}</span>
        <InboxDeliveryStatus status="running" />
      </header>
      <p v-if="row.text">{{ row.text }}</p>
    </article>
    <div v-if="halted" class="chain-stop">
      <InboxDeliveryStatus status="blocked" />
      <span>{{ t.inbox.delivery.chain.reached }}</span>
      <span v-if="chain">
        {{ t.inbox.delivery.chain.usage(chain.activations, delivery.snapshot.settings.activations) }}
        {{ t.inbox.delivery.chain.activations }} ·
        {{ t.inbox.delivery.chain.minutes(chain.minutes, delivery.snapshot.settings.chainMinutes) }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.live-answer {
  padding: 12px 0;
  border-top: 1px solid var(--line);
}

.live-answer header,
.chain-stop {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
}

.live-answer header,
.live-answer p {
  color: var(--muted);
}

.live-answer header :not(strong),
.chain-stop {
  font-size: var(--text-s);
}

.live-answer header strong {
  color: var(--text);
}

.live-answer p {
  margin: 4px 0 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.chain-stop {
  margin-block: 4px 10px;
  padding: 8px 10px;
  color: var(--muted);
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-m);
}
</style>
