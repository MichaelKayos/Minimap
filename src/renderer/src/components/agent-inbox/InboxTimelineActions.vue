<script setup lang="ts">
import { computed } from 'vue'
import { useInboxViewStore } from '../../stores/inbox-view'
import { isIncoming, type InboxRow } from '../../agent-inbox/threads'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { useMessages } from '../../composables/use-i18n'
import { useInboxQuestionFailures } from '../../stores/inbox-question-failures'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'
import InboxQuestionCard from './InboxQuestionCard.vue'
const props = defineProps<{
  message: InboxMessage
  thread: InboxRow['thread']
  profiles: AgentProfile[]
  question: boolean
}>()
const t = useMessages()
const memory = useInboxViewStore()
const failures = useInboxQuestionFailures()
/** Die Antwort auf diese Rückfrage des Autopiloten ging nicht hinaus (cli-aufrufe/57). */
const unsent = computed(() => {
  const failure = failures.entries[props.message.id]
  return failure === 'run-ended' ? t.value.inbox.questions.runEnded : failure && t.value.failures.refusals[failure]
})
const seen = computed(() => memory.seen.has(props.message.id))
const label = computed(() => (seen.value ? t.value.inbox.view.markUnread : t.value.inbox.view.markRead))
</script>
<template>
  <InboxQuestionCard v-if="question" :message="message" :thread="thread" :profiles="profiles" />
  <p v-if="unsent" class="unsent">
    <InboxDeliveryStatus status="failed" />
    <span>{{ unsent }}</span>
  </p>
  <button v-if="isIncoming(message)" class="button quiet mark small" @click="memory.mark([message.id], !seen)">
    {{ label }}
  </button>
</template>
<style scoped>
.unsent {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: baseline;
  margin: 8px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.mark {
  padding: 3px 4px;
}
</style>
