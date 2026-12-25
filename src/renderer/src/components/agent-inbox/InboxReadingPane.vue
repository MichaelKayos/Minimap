<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { useInboxViewStore } from '../../stores/inbox-view'
import InboxAgentWork from './InboxAgentWork.vue'
import InboxLiveDelivery from './InboxLiveDelivery.vue'
import InboxMessageDeliveries from './InboxMessageDeliveries.vue'
import InboxConversation from './InboxConversation.vue'
import InboxChatActions from './InboxChatActions.vue'
import InboxComposer from './InboxComposer.vue'
import type { InboxRow } from '../../agent-inbox/threads'
defineProps<{ row: InboxRow; profiles: AgentProfile[]; detailsOpen: boolean }>()
const emit = defineEmits<{ back: []; details: [] }>()
const memory = useInboxViewStore()
const t = useMessages()
const conversation = useTemplateRef('conversation')
const composer = useTemplateRef('composer')
function reply(message: InboxMessage, forward: boolean) {
  void composer.value?.reply(message, forward)
}
defineExpose({
  end: () => conversation.value?.end(),
  focusHeading: () => conversation.value?.focusHeading(),
  async focusMessage(id: string) {
    await conversation.value?.focusMessage(id)
  }
})
</script>
<template>
  <InboxConversation
    ref="conversation"
    @reply="reply"
    :row="row"
    :profiles="profiles"
    :details-open="detailsOpen"
    @back="emit('back')"
    @details="emit('details')"
  >
    <template #menu="{ thread }">
      <button
        v-if="thread.lifecycle === 'open'"
        class="button quiet pin"
        :aria-pressed="memory.pinned.has(thread.id)"
        @click="memory.update({ kind: 'pin', id: thread.id, pinned: !memory.pinned.has(thread.id) })"
      >
        {{ memory.pinned.has(thread.id) ? t.inbox.view.unpin : t.inbox.view.pin }}
      </button>
      <InboxChatActions :key="thread.id" :thread="thread"
    /></template>
    <template #message-actions="{ message, thread }"
      ><InboxMessageDeliveries :message="message" /><InboxAgentWork :message="message" :thread="thread"
    /></template>
    <template #timeline-end="{ thread }"><InboxLiveDelivery :thread="thread" /></template>
    <template #footer="{ thread }">
      <InboxChatActions v-if="thread.lifecycle === 'archived'" :key="thread.id" :thread="thread" footer />
      <InboxComposer
        v-else
        ref="composer"
        @jump="conversation?.focusMessage($event)"
        :key="thread.id"
        :thread="thread"
      />
    </template>
  </InboxConversation>
</template>
<style scoped>
.pin {
  font-size: var(--text-s);
  padding: 4px 8px;
  min-height: 28px;
}
</style>
