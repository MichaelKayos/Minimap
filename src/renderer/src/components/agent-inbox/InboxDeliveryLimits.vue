<script setup lang="ts">
import { computed } from 'vue'
import { currentChainId } from '../../agent-inbox/delivery-state'
import type { InboxThread } from '../../agent-inbox/threads'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'

const props = defineProps<{ thread: InboxThread }>()
const delivery = useInboxDelivery()
const t = useMessages()
const current = computed(() =>
  delivery.snapshot.chains?.find(({ correlationId }) => correlationId === currentChainId(props.thread))
)
const limits = computed(() => delivery.snapshot.settings)
const open = computed(
  () =>
    (delivery.byThread.get(props.thread.id) ?? []).filter(({ status }) =>
      ['queued', 'awaiting_approval', 'running', 'blocked'].includes(status)
    ).length
)
</script>

<template>
  <dl>
    <dt>{{ t.inbox.delivery.chain.openDeliveries }}</dt>
    <dd>{{ open }}</dd>
  </dl>
  <h3>{{ t.inbox.delivery.chain.limits }}</h3>
  <dl>
    <dt>{{ t.inbox.delivery.chain.activations }}</dt>
    <dd :class="{ reached: current && current.activations >= limits.activations }">
      {{ t.inbox.delivery.chain.usage(current?.activations ?? 0, limits.activations) }}
    </dd>
    <dt>{{ t.inbox.delivery.chain.delegations }}</dt>
    <dd :class="{ reached: current && limits.delegations > 0 && current.delegations >= limits.delegations }">
      {{ t.inbox.delivery.chain.usage(current?.delegations ?? 0, limits.delegations) }}
    </dd>
    <dt>{{ t.inbox.delivery.chain.duration }}</dt>
    <dd :class="{ reached: current && current.minutes >= limits.chainMinutes }">
      {{ t.inbox.delivery.chain.minutes(current?.minutes ?? 0, limits.chainMinutes) }}
    </dd>
  </dl>
</template>

<style scoped>
h3 {
  margin: 16px 0 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

dl {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  margin: 2px 0 0;
  gap: 2px 8px;
}

dd {
  margin: 0;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.reached {
  color: var(--red);
}
</style>
