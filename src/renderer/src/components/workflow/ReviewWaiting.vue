<script setup lang="ts">
import { useNow } from '../../composables/use-now'
import { useMessages } from '../../composables/use-i18n'
import { useInboxStore } from '../../stores/inbox'
import { nameOf } from '../../agent-inbox/threads'
import { formatTime, formatWait } from '../../util/format'
import { useReviewChatStore } from '../../stores/review-chat'
defineProps<{ path: string }>()
defineEmits<{ open: [id: string] }>()
const chat = useReviewChatStore()
const inbox = useInboxStore()
const t = useMessages()
const now = useNow()
</script>
<template>
  <div v-for="item in chat.waiting(path)" :key="item.id" class="waiting-review">
    <span
      >{{ t.workflow.reviewChat.pending }} ·
      {{ item.to.map((id) => nameOf(id, inbox.recipients, t.inbox.owner)).join(', ') }} ·
      <time :title="formatTime(Date.parse(item.createdAt))">{{
        formatWait(Date.parse(item.createdAt), now)
      }}</time></span
    >
    <button type="button" class="button quiet" @click="$emit('open', item.id)">
      {{ t.workflow.reviewChat.question }}
    </button>
  </div>
</template>
<style scoped>
.waiting-review {
  display: flex;
  align-items: baseline;
  gap: 4px 8px;
  flex-wrap: wrap;
  font-size: var(--text-m);
  color: var(--muted);
}
button {
  font-size: inherit;
  color: var(--accent);
  min-height: 26px;
  padding: 3px 6px;
}
</style>
