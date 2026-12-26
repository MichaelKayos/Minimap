<script setup lang="ts">
/** Was Agenten in dieser Unterhaltung noch zu tun haben und was sich damit tun lässt. */
import type { InboxOrder } from '../../../../../shared/inbox-view'
import { useRemoteText } from '../../composables/use-remote-text'

defineProps<{ orders: InboxOrder[]; allowed: boolean; locked: boolean }>()
defineEmits<{ act: [order: InboxOrder, action: InboxOrder['actions'][number]] }>()
const t = useRemoteText()
const look = (state: InboxOrder['state']): string => {
  if (state === 'running') return 'status-running'
  return state === 'queued' ? 'status-free' : 'status-needs-you'
}
</script>

<template>
  <section>
    <h2>{{ t.inbox.orders }}</h2>
    <ul class="rows">
      <li v-for="order in orders" :key="order.id">
        <span class="who">
          <b>{{ order.agent }}</b>
          <span class="status-label" :class="look(order.state)"
            ><span class="status-dot" /><span class="status-word">{{ t.inbox.state[order.state] }}</span></span
          >
          <span v-if="order.elsewhere" class="quiet">{{ t.inbox.elsewhere }}</span>
        </span>
        <span v-if="allowed && order.actions.length" class="ways">
          <button
            v-for="action in order.actions"
            :key="action"
            type="button"
            class="button"
            :aria-label="t.inbox.actionFor(t.inbox.action[action], order.agent)"
            :disabled="locked"
            @click="$emit('act', order, action)"
          >
            {{ t.inbox.action[action] }}
          </button>
        </span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
}

.who {
  display: grid;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.ways {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-left: auto;
}
</style>
