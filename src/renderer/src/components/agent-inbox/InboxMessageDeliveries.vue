<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Delivery } from '../../../../shared/agent-inbox/delivery'
import type { SessionId } from '../../../../shared/brands'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import { nameOf } from '../../agent-inbox/threads'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxStore } from '../../stores/inbox'
import InboxDeliveryDialog from './InboxDeliveryDialog.vue'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'
import InboxTranscriptDialog from './InboxTranscriptDialog.vue'

const props = defineProps<{ message: InboxMessage }>()
const delivery = useInboxDelivery()
const inbox = useInboxStore()
const draft = ref(false)
const transcript = ref<{ id: SessionId; name: string; attempt: number }>()
const t = useMessages()
const rows = computed(() => delivery.byMessage.get(props.message.id) ?? [])

function recipient(id: string): string {
  return nameOf('agent:' + id, inbox.profiles, t.value.inbox.owner)
}

function openTranscript(row: Delivery): void {
  if (row.sessionId) transcript.value = { id: row.sessionId, name: recipient(row.recipient), attempt: row.attempt }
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
        <InboxDeliveryStatus :status="row.status" />
        <span v-if="row.reason">{{ t.inbox.delivery.reasons[row.reason] }}</span>
      </button>
    </li>
  </ul>
  <InboxDeliveryDialog v-if="draft && !transcript" :message="message" :deliveries="rows" @close="draft = false">
    <template #transcript="{ delivery: row }">
      <button v-if="row.sessionId" class="button quiet" type="button" @click="openTranscript(row)">
        {{ t.inbox.transcript.open }}
      </button>
    </template>
  </InboxDeliveryDialog>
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
