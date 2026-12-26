<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Delivery, DeliveryControl } from '../../../../shared/agent-inbox/delivery'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import { deliveryActions } from '../../../../shared/agent-inbox/delivery-actions'
import { providerLimits, providerName } from '../../agent-inbox/profiles'
import { nameOf } from '../../agent-inbox/threads'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxStore } from '../../stores/inbox'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InboxAgentMark from './InboxAgentMark.vue'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'

const props = defineProps<{ message: InboxMessage; deliveries: Delivery[] }>()
const emit = defineEmits<{ close: [] }>()
const delivery = useInboxDelivery()
const inbox = useInboxStore()
const t = useMessages()
const pending = ref(new Set<string>())
const stopping = ref(new Set<string>())
const failed = ref<string>()

const rows = computed(() =>
  props.deliveries.map((row) => {
    const recipient = inbox.recipients.find((p) => p.id === row.recipient)
    const mailbox = recipient?.provider === 'mailbox'
    const label = recipient && [providerName(recipient.provider, t.value), ...providerLimits(recipient, t.value)]
    return { row, mailbox, label: label?.join(' · ') }
  })
)
function time(timestamp: number): string {
  return new Intl.DateTimeFormat(currentLocale(), { timeStyle: 'short' }).format(timestamp)
}

function actionState(row: Delivery) {
  return deliveryActions(row).map((action) => {
    const stoppingNow = action === 'stop' && stopping.value.has(row.id)
    return {
      action,
      quiet: action === 'cancel',
      disabled: pending.value.has(row.id) || stoppingNow,
      label: stoppingNow ? t.value.inbox.delivery.stopping : t.value.inbox.delivery.actions[action]
    }
  })
}

async function act(row: Delivery, action: DeliveryControl['action']): Promise<void> {
  if (pending.value.has(row.id)) return
  pending.value.add(row.id)
  failed.value = undefined
  if (action === 'stop') stopping.value.add(row.id)
  const result = await delivery.control({ id: row.id, action })
  if ('reason' in result) {
    failed.value = row.id
    stopping.value.delete(row.id)
  }
  pending.value.delete(row.id)
}
</script>

<template>
  <ModalDialog
    class="modal-dialog inbox-delivery-dialog"
    aria-labelledby="inbox-delivery-title"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <div>
        <h1 id="inbox-delivery-title">{{ t.inbox.delivery.title }}</h1>
        <p class="subtitle">
          {{
            t.inbox.delivery.from(
              t.inbox.kinds[message.kind],
              nameOf(message.from, inbox.recipients, t.inbox.owner),
              time(Date.parse(message.createdAt))
            )
          }}
        </p>
      </div>
      <button
        class="button quiet close"
        type="button"
        :aria-label="t.inbox.delivery.close"
        autofocus
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">{{ t.inbox.delivery.recipients }}</th>
            <th scope="col">{{ t.inbox.delivery.state }}</th>
            <th scope="col">{{ t.inbox.delivery.attempt }}</th>
            <th scope="col">{{ t.inbox.delivery.time }}</th>
            <td />
          </tr>
        </thead>
        <tbody>
          <tr v-for="{ row, mailbox, label } in rows" :key="row.id">
            <th scope="row">
              <InboxAgentMark :id="row.recipient" :mailbox="mailbox" />
              {{ nameOf('agent:' + row.recipient, inbox.recipients, t.inbox.owner) }}
              <small v-if="label">{{ label }}</small>
              <code v-if="row.sessionId" class="session-id" :title="row.sessionId">{{
                row.sessionId.slice(0, 8)
              }}</code>
            </th>
            <td>
              <InboxDeliveryStatus :status="row.status" :stuck="row.stuck" />
              <div v-if="row.reason" class="reason">{{ t.inbox.delivery.reasons[row.reason] }}</div>
            </td>
            <td class="numeric">{{ row.attempt || '–' }}</td>
            <td class="numeric">
              <time :datetime="new Date(row.updatedAt).toISOString()">{{ time(row.updatedAt) }}</time>
            </td>
            <td>
              <div class="delivery-actions">
                <button
                  v-for="action in actionState(row)"
                  :key="action.action"
                  type="button"
                  class="button small"
                  :class="{ quiet: action.quiet }"
                  :disabled="action.disabled"
                  @click="act(row, action.action)"
                >
                  {{ action.label }}
                </button>
                <slot name="transcript" :delivery="row" />
              </div>
              <div v-if="failed === row.id" class="error" role="status">{{ t.inbox.delivery.commandFailed }}</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="file">
      <strong>{{ t.inbox.delivery.file }}</strong>
      <code>.minimap/chats/{{ message.threadId }}/{{ message.id }}.md</code>
    </div>
    <footer class="dialog-actions">
      <button type="button" class="button" @click="emit('close')">{{ t.inbox.delivery.close }}</button>
    </footer>
  </ModalDialog>
</template>

<style scoped>
.inbox-delivery-dialog {
  width: min(760px, calc(100vw - 24px));
}

.file strong,
.reason,
th[scope='col'] {
  color: var(--muted);
  font-size: var(--text-s);
}

.table-wrap {
  padding: 16px;
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  text-align: start;
}

th,
td {
  padding: 8px;
  border-bottom: 1px solid var(--line);
  text-align: start;
  vertical-align: middle;
}

.session-id {
  display: block;
  color: var(--muted);
  font: var(--text-s) var(--mono);
}

.numeric {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.delivery-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
}

.file {
  display: grid;
  gap: 8px;
  padding: 16px;
  border-top: 1px solid var(--line);
}

.file code {
  color: var(--muted);
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
}

.error {
  margin-top: 4px;
  color: var(--red);
  font-size: var(--text-s);
  text-align: end;
}
</style>
