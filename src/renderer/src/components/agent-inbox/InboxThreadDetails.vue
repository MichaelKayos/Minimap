<script setup lang="ts">
import type { AgentProfile } from '../../../../shared/agent-inbox/model'
import { nameOf, profileOf, type InboxRow } from '../../agent-inbox/threads'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import InboxReferences from './InboxReferences.vue'

defineProps<{ row: InboxRow; profiles: AgentProfile[] }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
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
          t.inbox.involvement[profileOf(participant, profiles)!.activation]
        }}</span>
      </li>
    </ul>
    <h3 class="inbox-detail-heading">{{ t.inbox.labels.mode }}</h3>
    <div>{{ t.inbox.modes[row.thread.mode] }}</div>
    <h3 class="inbox-detail-heading" v-if="row.thread.references.length">{{ t.inbox.labels.links }}</h3>
    <InboxReferences :entries="row.thread.references" show-kind />
    <h3 class="inbox-detail-heading">{{ t.inbox.labels.open }}</h3>
    <dl>
      <dt>{{ t.inbox.labels.questions }}</dt>
      <dd>{{ row.questions }}</dd>
    </dl>
    <slot :thread="row.thread" />
    <h3 class="inbox-detail-heading">{{ t.inbox.labels.folder }}</h3>
    <code>.minimap/chats/{{ row.thread.id }}/</code>
  </aside>
</template>

<style scoped>
.thread-details {
  position: absolute;
  inset: 0 0 0 auto;
  z-index: 5;
  width: 300px;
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

@container inbox (min-width: 1540px) {
  .thread-details {
    position: static;
  }
}

@container inbox (max-width: 760px) {
  .thread-details {
    width: 100%;
  }
}
</style>
