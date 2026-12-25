<script setup lang="ts">
import { computed } from 'vue'
import { useInboxViewStore } from '../../stores/inbox-view'
import { useInboxAgents } from '../../stores/inbox-agents'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import InboxDeliveryStatus from './InboxDeliveryStatus.vue'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { agentWorkLines } from '../../agent-inbox/agent-work'
import { nameOf, profileOf, type InboxRow } from '../../agent-inbox/threads'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import AppIcon from '../ui/AppIcon.vue'
import InboxLabels from './InboxLabels.vue'
import InboxReferences from './InboxReferences.vue'

const props = defineProps<{ row: InboxRow; profiles: AgentProfile[] }>()
const emit = defineEmits<{ close: [] }>()
const t = useInboxProfileMessages()
const delivery = useInboxDelivery()
const agents = useInboxAgents()
const memory = useInboxViewStore()
const expanded = computed(() => memory.preferences.expanded ?? [])
const entries = computed(() => [
  ...(delivery.byThread.get(props.row.thread.id) ?? []).map(({ id, recipient, status }) => ({
    key: id,
    name: nameOf('agent:' + recipient, props.profiles, t.value.inbox.owner),
    status
  })),
  ...agentWorkLines(props.row.thread, agents.agents)
])
function toggle(key: 'rights' | 'metadata' | 'chain', event: Event) {
  if (!(event.target instanceof HTMLDetailsElement) || expanded.value.includes(key) === event.target.open) return
  memory.configure({ expanded: event.target.open ? [...expanded.value, key] : expanded.value.filter((x) => x !== key) })
}
</script>

<template>
  <aside class="thread-details" :aria-label="t.inbox.details" @keydown.esc.stop="emit('close')">
    <div class="details-head">
      <h2>{{ t.inbox.details }}</h2>
      <button
        class="icon-button"
        type="button"
        :title="t.inbox.closeDetails"
        :aria-label="t.inbox.closeDetails"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <h3 class="inbox-detail-heading">{{ t.inbox.labels.participants }}</h3>
    <ul class="participants">
      <li v-for="participant in row.thread.participants" :key="participant">
        <span>{{ nameOf(participant, profiles, t.inbox.owner) }}</span>
        <span v-if="profileOf(participant, profiles)" class="sub">{{
          profileOf(participant, profiles)?.provider === 'mailbox'
            ? t.inbox.view.mailbox
            : t.inbox.involvement[profileOf(participant, profiles)!.activation]
        }}</span>
      </li>
    </ul>
    <InboxLabels :thread="row.thread.id" :key="row.thread.id" />
    <h3 class="inbox-detail-heading">{{ t.inbox.chatWrites.tasks }}</h3>
    <ul class="participants">
      <li v-for="entry in entries" :key="entry.key">
        {{ entry.name }}
        <InboxDeliveryStatus :status="entry.status" />
      </li>
    </ul>
    <p v-if="!entries.length">{{ t.inbox.view.jobsEmpty }}</p>
    <h3 class="inbox-detail-heading" v-if="row.thread.references.length">{{ t.inbox.labels.links }}</h3>
    <InboxReferences :entries="row.thread.references" show-kind />
    <h3 class="inbox-detail-heading">{{ t.inbox.labels.open }}</h3>
    <dl>
      <dt>{{ t.inbox.labels.questions }}</dt>
      <dd>{{ row.questions }}</dd>
    </dl>
    <details :open="expanded.includes('chain')" @toggle="toggle('chain', $event)">
      <summary>{{ t.inbox.delivery.chain.limits }}</summary>
      <slot :thread="row.thread" />
    </details>
    <details :open="expanded.includes('rights')" @toggle="toggle('rights', $event)">
      <summary>{{ t.inbox.chatWrites.rights }}</summary>
      <ul class="participants">
        <li v-for="agent in profiles.filter((p) => row.thread.participants.includes('agent:' + p.id))" :key="agent.id">
          {{ agent.name }} <span class="sub">{{ t.inboxProfile.capabilities[agent.capabilityProfile] }}</span>
        </li>
      </ul>
    </details>
    <details :open="expanded.includes('metadata')" @toggle="toggle('metadata', $event)">
      <summary>{{ t.inbox.chatWrites.metadata }}</summary>
      <h3 class="inbox-detail-heading">{{ t.inbox.labels.mode }}</h3>
      <div>{{ t.inbox.modes[row.thread.mode] }}</div>
      <h3 class="inbox-detail-heading">{{ t.inbox.labels.folder }}</h3>
      <code>.minimap/chats/{{ row.thread.id }}/</code>
    </details>
  </aside>
</template>

<style scoped>
.thread-details {
  position: absolute;
  inset: 0 0 0 auto;
  z-index: 5;
  width: var(--detail-width, 300px);
  min-height: 0;
  padding: 16px;
  overflow-y: auto;
  background: var(--sidebar);
  border-left: 1px solid var(--line);
  font-size: var(--text-m);
}

.details-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: -4px -4px 6px 0;
}

h2 {
  margin: 0;
  font-size: var(--text-l);
}

.participants {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.participants li {
  display: flex;
  align-items: center;
  min-height: 28px;
  gap: 8px;
}

.sub {
  color: var(--muted);
  font-size: var(--text-s);
}

dl {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  margin: 0;
  gap: 2px 8px;
}

dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

code {
  color: var(--muted);
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
}

@container inbox (min-width: 1200px) {
  .thread-details {
    position: static;
  }
}

@container inbox (max-width: 799px) {
  .thread-details {
    width: 100%;
  }
}
details {
  border-top: 1px solid var(--line);
  padding-block: 10px;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
</style>
