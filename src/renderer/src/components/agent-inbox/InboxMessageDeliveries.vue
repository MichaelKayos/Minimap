<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import type { Delivery } from '../../../../shared/agent-inbox/delivery'
import type { JobSummary } from '../../../../shared/agent-inbox/jobs'
import type { SessionId } from '../../../../shared/brands'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import { nameOf } from '../../agent-inbox/threads'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useInboxChatOpenStore } from '../../stores/inbox-chat-open'
import { useInboxAttentionStore } from '../../stores/inbox-attention'
import { useInboxDeferrals } from '../../stores/inbox-deferrals'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxStore } from '../../stores/inbox'
import InboxDeliveryActions from './InboxDeliveryActions.vue'
import InboxDeliveryDialog from './InboxDeliveryDialog.vue'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'
import InboxJobDialog from './InboxJobDialog.vue'
import InboxSnooze from './InboxSnooze.vue'
import InboxTranscriptDialog from './InboxTranscriptDialog.vue'
import InboxUnheard from './InboxUnheard.vue'

const props = defineProps<{ message: InboxMessage }>()
const delivery = useInboxDelivery()
const attention = useInboxAttentionStore()
const reminders = useInboxDeferrals()
const inbox = useInboxStore()
const draft = ref(false)
const transcript = ref<{ id: SessionId; name: string; attempt: number }>()
const job = shallowRef<JobSummary>()
const jobFailed = ref<string>()
const chats = useInboxChatOpenStore()
const t = useMessages()
const thread = computed(() => inbox.snapshot.threads.find(({ id }) => id === props.message.threadId))
const rows = computed(() => delivery.byMessage.get(props.message.id) ?? [])

function recipient(id: string): string {
  return nameOf('agent:' + id, inbox.recipients, t.value.inbox.owner)
}

function openTranscript(row: Delivery): void {
  if (row.sessionId) transcript.value = { id: row.sessionId, name: recipient(row.recipient), attempt: row.attempt }
}

async function openJob(id: string): Promise<void> {
  jobFailed.value = undefined
  const result = await api.inboxJobs.list().catch(() => ({ reason: 'unavailable' }))
  job.value = 'value' in result ? result.value.find((item) => item.deliveryId === id) : undefined
  if (!job.value) jobFailed.value = id
}

function closeJob(): void {
  job.value = undefined
  draft.value = false
}

function jump(threadId: string, messageId: string): void {
  closeJob()
  void chats.openChat(threadId, messageId)
}

function closeTranscript(): void {
  transcript.value = undefined
  draft.value = false
}
</script>

<template>
  <ul v-if="rows.length" class="deliveries">
    <li v-for="row in rows" :key="row.id">
      <button type="button" class="delivery-button" @click="draft = true">
        {{ t.inbox.recipients(recipient(row.recipient)) }}
        <InboxDeliveryStatus :status="row.status" :stuck="row.stuck" />
        <span v-if="row.reason">{{ t.inbox.delivery.reasons[row.reason] }}</span>
      </button>
      <InboxSnooze
        v-if="attention.deliveryIds.has(row.id)"
        :thread-id="row.threadId"
        :message-id="row.messageId"
        :delivery-id="row.id"
        :until="reminders.entries[row.id]"
      />
    </li>
  </ul>
  <InboxUnheard v-else :message="message" />
  <InboxDeliveryDialog v-if="draft && !transcript && !job" :message="message" :deliveries="rows" @close="draft = false">
    <template #transcript="{ delivery: row }">
      <InboxDeliveryActions
        :delivery="row"
        :failed="jobFailed === row.id"
        @transcript="openTranscript(row)"
        @decide="openJob(row.id)"
        @open="jump"
      />
    </template>
  </InboxDeliveryDialog>
  <InboxJobDialog
    v-if="job"
    :key="job.deliveryId"
    :job="job"
    :message="message"
    :title="thread?.title ?? ''"
    :from="nameOf(message.from, inbox.recipients, t.inbox.owner)"
    :to="nameOf(job.recipient, inbox.recipients, t.inbox.owner)"
    :archived="thread?.lifecycle === 'archived'"
    @changed="closeJob"
    @open="jump"
    @close="job = undefined"
    @refresh="openJob(job.deliveryId)"
  />
  <InboxTranscriptDialog
    v-if="transcript"
    :session-id="transcript.id"
    :name="transcript.name"
    :attempt="transcript.attempt"
    @back="transcript = undefined"
    @close="closeTranscript"
  />
</template>

<style scoped>
.deliveries {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.delivery-button {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: baseline;
  padding: 0 2px;
  border: 0;
  border-radius: var(--radius-s);
  background: none;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-s);
  text-align: start;
  cursor: pointer;
}

.delivery-button:hover {
  color: var(--text);
  background: var(--hover);
}
</style>
