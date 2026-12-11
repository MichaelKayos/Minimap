<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import { useInboxAttentionStore } from '../../stores/inbox-attention'
import type { InboxAttentionItem } from '../../../../shared/agent-inbox/questions'

const t = useMessages()
const store = useInboxAttentionStore()

function status(kind: InboxAttentionItem['kind']): string {
  if (kind === 'permission-required') return t.value.inbox.delivery.reasons[kind]
  if (kind === 'failed' || kind === 'uncertain') return t.value.inbox.questions[kind]
  return t.value.inbox.states.needs
}
</script>

<template>
  <section v-if="store.items.length" class="inbox-attention-links" :aria-label="t.inbox.questions.needs">
    <h2>{{ t.inbox.questions.needs }}</h2>
    <ul>
      <li v-for="item in store.items" :key="item.id">
        <button type="button" class="button" @click="store.visit(item)">
          <span class="status-needs-you status-word">{{ status(item.kind) }}</span>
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
