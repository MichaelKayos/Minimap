<script setup lang="ts">
import type { DeliveryStatus } from '../../../../shared/agent-inbox/delivery'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ status: DeliveryStatus }>()
const t = useMessages()
</script>

<template>
  <span class="delivery-status" :class="status">{{ t.inbox.delivery.status[status] }}</span>
</template>

<style scoped>
.delivery-status {
  color: var(--muted);
  font-weight: 600;
}

.delivery-status::before {
  display: inline-block;
  box-sizing: border-box;
  width: 7px;
  height: 7px;
  margin-inline-end: 4px;
  border: 1px solid currentColor;
  border-radius: 50%;
  content: '';
}

.delivery-status.running {
  color: var(--blue);
}

.delivery-status.awaiting_approval {
  color: var(--amber);
}

.delivery-status:is(.blocked, .failed, .uncertain) {
  color: var(--red);
}

.delivery-status:is(.running, .awaiting_approval, .blocked, .failed, .uncertain)::before {
  background: currentColor;
}
</style>
