<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useInboxAttentionStore } from '../../stores/inbox-attention'
import type { InboxAttentionItem } from '../../../../shared/agent-inbox/questions'

const t = useMessages()
const store = useInboxAttentionStore()

const status = computed<Record<InboxAttentionItem['kind'], string>>(() => {
  const { delivery, states, questions } = t.value.inbox
  return {
    question: states.needs,
    decision_request: states.needs,
    'permission-required': delivery.reasons['permission-required'],
    approval: delivery.status.awaiting_approval,
    limit: delivery.status.blocked,
    'signed-out': delivery.reasons['signed-out'],
    'rate-limited': delivery.reasons['rate-limited'],
    'account-missing': delivery.reasons['account-missing'],
    'account-duplicate': delivery.reasons['account-duplicate'],
    'account-unreachable': delivery.reasons['account-unreachable'],
    'account-off': delivery.reasons['account-off'],
    'project-unknown': delivery.reasons['project-unknown'],
    failed: questions.failed,
    uncertain: questions.uncertain,
    stuck: delivery.stuck
  }
})
function label({ kind, stuck }: InboxAttentionItem): string {
  const { delivery } = t.value.inbox
  return stuck ? `${delivery.stuck} · ${delivery.reasons[stuck]}` : status.value[kind]
}
</script>

<template>
  <section v-if="store.items.length" class="inbox-attention-links" :aria-label="t.inbox.questions.needs">
    <h2>{{ t.inbox.questions.needs }}</h2>
    <ul>
      <li v-for="item in store.items" :key="item.id">
        <button type="button" class="button" @click="store.visit(item)">
          <span class="status-needs-you status-word">{{ label(item) }}</span>
          <span class="truncate">{{ item.title }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.inbox-attention-links {
  padding: 0 var(--page-inline) 12px;
}
h2 {
  margin: 0 0 6px;
  font-size: var(--text-m);
}
ul {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  min-width: 0;
  max-width: 100%;
}
button {
  max-width: 100%;
  gap: 8px;
}
</style>
