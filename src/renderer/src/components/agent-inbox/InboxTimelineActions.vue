<script setup lang="ts">
import { computed } from 'vue'
import { useInboxViewStore } from '../../stores/inbox-view'
import { isIncoming, type InboxRow } from '../../agent-inbox/threads'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { useMessages } from '../../composables/use-i18n'
import InboxQuestionCard from './InboxQuestionCard.vue'
const props = defineProps<{
  message: InboxMessage
  thread: InboxRow['thread']
  profiles: AgentProfile[]
  question: boolean
}>()
const t = useMessages()
const memory = useInboxViewStore()
const seen = computed(() => memory.seen.has(props.message.id))
const label = computed(() => (seen.value ? t.value.inbox.view.markUnread : t.value.inbox.view.markRead))
</script>
<template>
  <InboxQuestionCard v-if="question" :message="message" :thread="thread" :profiles="profiles" />
  <button v-if="isIncoming(message)" class="button quiet mark small" @click="memory.mark([message.id], !seen)">
    {{ label }}
  </button>
</template>
<style scoped>
.mark {
  padding: 3px 4px;
}
</style>
