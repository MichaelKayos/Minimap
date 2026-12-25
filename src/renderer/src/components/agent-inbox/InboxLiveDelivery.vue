<script setup lang="ts">
import { computed } from 'vue'
import { isChainLimit } from '../../../../shared/agent-inbox/delivery'
import { currentChainId } from '../../agent-inbox/delivery-state'
import { agentWorkLines } from '../../agent-inbox/agent-work'
import { nameOf, type InboxThread } from '../../agent-inbox/threads'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxAgents } from '../../stores/inbox-agents'
import { useInboxStore } from '../../stores/inbox'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'

const props = defineProps<{ thread: InboxThread }>()
const t = useMessages()
const delivery = useInboxDelivery()
const inbox = useInboxStore()
const agents = useInboxAgents()
const rows = computed(() => delivery.byThread.get(props.thread.id) ?? [])
/** Wer gerade antwortet: Profile des Projekts aus der Zustellung, Minimap-Agenten aus ihrer Laufzeit. */
const running = computed(() =>
  [
    ...rows.value.map(({ id, recipient, status }) => ({
      key: id,
      name: nameOf('agent:' + recipient, inbox.recipients, t.value.inbox.owner),
      status
    })),
    ...agentWorkLines(props.thread, agents.agents)
  ].filter(({ status }) => status === 'running')
)
const halted = computed(() => {
  const id = currentChainId(props.thread)
  return rows.value.find(
    ({ messageId, status, reason }) =>
      (status === 'blocked' || status === 'uncertain') &&
      isChainLimit(reason) &&
      props.thread.messages.some((message) => message.id === messageId && message.correlationId === id)
  )
})
const chain = computed(() =>
  delivery.snapshot.chains?.find(({ correlationId }) => correlationId === currentChainId(props.thread))
)
</script>

<template>
  <div>
    <article v-for="row in running" :key="row.key" class="live-answer">
      <header class="message-byline live-heading">
        <strong class="live-author">{{ row.name }}</strong>
        <span class="live-kind">{{ t.inbox.kinds.response }}</span>
        <InboxDeliveryStatus status="running" />
      </header>
    </article>
    <div v-if="halted" class="chain-stop message-byline">
      <InboxDeliveryStatus status="blocked" />
      <span>{{ t.inbox.delivery.chain.reached }}</span>
      <span v-if="chain">
        {{
          t.inbox.delivery.chain.usage(
            chain.activations,
            chain.limits?.activations ?? delivery.snapshot.settings.activations
          )
        }}
        {{ t.inbox.delivery.chain.activations }} ·
        {{
          t.inbox.delivery.chain.minutes(
            chain.minutes,
            chain.limits?.chainMinutes ?? delivery.snapshot.settings.chainMinutes
          )
        }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.live-answer {
  padding: 12px 0;
  border-top: 1px solid var(--line);
}

.live-heading {
  color: var(--muted);
}

.live-kind,
.chain-stop {
  font-size: var(--text-s);
}

.live-author {
  color: var(--text);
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
