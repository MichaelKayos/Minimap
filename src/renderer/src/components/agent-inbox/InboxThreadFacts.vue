<script setup lang="ts">
import type { DeliveryReason, DeliveryStatus } from '../../../../shared/agent-inbox/delivery'
import { useMessages } from '../../composables/use-i18n'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'

defineProps<{
  local?: 'invalid' | 'archived' | 'needs' | undefined
  status?: DeliveryStatus | undefined
  /** Der Grund, wenn der Auftrag hängt. */
  stuck?: DeliveryReason | undefined
  unread?: number
  reference?: string | undefined
  referenceTitle?: string
}>()
const t = useMessages()
</script>

<template>
  <span class="inline-content">
    <span v-if="local" class="status" :data-kind="local">{{ t.inbox.states[local] }}</span>
    <InboxDeliveryStatus v-else-if="status" :status="status" :stuck="!!stuck" />
    <span v-if="!local && stuck" class="truncate">{{ t.inbox.delivery.reasons[stuck] }}</span>
    <span v-if="unread" class="new">{{ t.inbox.unread(unread) }}</span>
    <span v-if="reference" class="reference truncate" :title="referenceTitle">{{ reference }}</span>
  </span>
</template>

<style scoped>
.new {
  color: var(--text);
  font-weight: 600;
}

.reference {
  color: var(--hidden);
  font-family: var(--mono);
}

.status {
  flex: none;
  color: var(--muted);
  font-weight: 600;
}

[data-kind='needs'] {
  color: var(--amber);
}

[data-kind='invalid'] {
  color: var(--red);
}

.status::before {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-inline-end: 4px;
  border-radius: var(--radius-round);
  background: currentColor;
  content: '';
}
</style>
