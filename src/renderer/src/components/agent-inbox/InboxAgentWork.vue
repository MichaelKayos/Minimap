<script setup lang="ts">
/**
 * Der Stand der Minimap-Agenten unter einer Nachricht an sie (agents-actors-and-personas/71, REL-4): dasselbe Wort wie
 * bei der Zustellung an ein Profil des Projekts, beim Fehlschlag mit Grund, und „Stoppen“, solange einer denkt. Jede
 * Änderung sagt der Live-Bereich des Fensters an.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import { messageWorkLines, type AgentWorkLine } from '../../agent-inbox/agent-work'
import type { InboxThread } from '../../agent-inbox/threads'
import { announce } from '../../composables/use-announcer'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import { useInboxAgents } from '../../stores/inbox-agents'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'

const props = defineProps<{ message: InboxMessage; thread: InboxThread }>()
const t = useInboxProfileMessages()
const agents = useInboxAgents()
const list = useTemplateRef('list')
const stopping = ref(new Set<string>())
const failed = ref<string>()

function reasonOf({ fault, held, halted }: AgentWorkLine): string | undefined {
  if (fault) return t.value.agentMessages.shipped.faults[fault]
  if (halted) return t.value.inboxProfile.minimapAgent.halts[halted]
  return held && t.value.inboxProfile.minimapAgent.status[held]
}
const lines = computed(() =>
  messageWorkLines(props.message, props.thread, agents.agents).map((line) => ({ ...line, reason: reasonOf(line) }))
)
const spoken = computed(() =>
  lines.value
    .map(({ name, status, reason }) =>
      [name, t.value.inbox.delivery.status[status], reason].filter((part) => part !== undefined).join(' · ')
    )
    .join(', ')
)
watch(spoken, (text) => announce(text))

const stopLabel = ({ key }: AgentWorkLine) =>
  stopping.value.has(key) ? t.value.inbox.delivery.stopping : t.value.inbox.delivery.actions.stop

// Endet der Gedanke, während „Stoppen“ den Fokus hat, geht der Knopf mit: Der Fokus bleibt an der Nachricht.
watch(lines, async () => {
  const focused = document.activeElement
  if (!(focused instanceof HTMLElement) || !list.value?.contains(focused)) return
  const message = focused.closest<HTMLElement>('[data-inbox-message]')
  await nextTick()
  if (!focused.isConnected) message?.focus({ preventScroll: true })
})

async function stop({ key, agent, message }: AgentWorkLine): Promise<void> {
  if (stopping.value.has(key)) return
  stopping.value.add(key)
  failed.value = undefined
  const result = await agents.stop({ agent, chat: props.thread.id, message })
  if (!('reason' in result)) return
  failed.value = key
  stopping.value.delete(key)
}
</script>

<template>
  <ul v-if="lines.length" ref="list" class="agent-work">
    <li v-for="line in lines" :key="line.key" :data-agent-work="line.agent">
      <span>{{ line.name }}</span>
      <InboxDeliveryStatus :status="line.status" />
      <span v-if="line.reason">{{ line.reason }}</span>
      <template v-if="line.status === 'running'">
        <button type="button" class="button small" :aria-disabled="stopping.has(line.key)" @click="stop(line)">
          {{ stopLabel(line) }}
        </button>
        <span v-if="failed === line.key" role="status">{{ t.inbox.delivery.commandFailed }}</span>
      </template>
    </li>
  </ul>
</template>

<style scoped>
.agent-work {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: baseline;
  color: var(--muted);
  font-size: var(--text-s);
}

.button {
  margin-inline-start: 4px;
}
</style>
