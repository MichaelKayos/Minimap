<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { useInboxSearchKey } from '../../composables/use-inbox-search-key'
import { useMessages } from '../../composables/use-i18n'
import { useInboxStore } from '../../stores/inbox'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxAccess } from '../../stores/inbox-access'
import { displayState } from '../../agent-inbox/profiles'
import { isOpenDelivery } from '../../agent-inbox/delivery-state'
import type { InboxGrant } from '../../../../shared/agent-inbox/access'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import InboxTeamDialog from './InboxTeamDialog.vue'
import InboxDataTable from './InboxDataTable.vue'
import InboxAgentMark from './InboxAgentMark.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import AppIcon from '../ui/AppIcon.vue'

const emit = defineEmits<{
  edit: [id: string]
  manage: []
  write: [actor: string]
  promote: [grant: InboxGrant]
  rights: []
}>()
const store = useInboxStore()
const delivery = useInboxDelivery()
const access = useInboxAccess()
const t = useMessages()
const words = computed(() => t.value.inboxProfile)
const query = ref('')
const searchField = useTemplateRef('searchField')
const searchKey = useInboxSearchKey(searchField)
const provider = ref('')
const sort = ref(1)
const dialog = ref<'matrix' | 'team'>()
const selected = ref('')
const details = computed(() => rows.value.find((row) => row.agent.id === selected.value))

onMounted(() => void access.load())
function entry(agent: AgentProfile) {
  const actor = 'agent:' + agent.id
  const grant = access.snapshot?.grants.find((g) => g.requested.actor === actor && g.state === 'approved')
  const temporary = store.snapshot.profiles.some((p) => p.id === agent.id) ? undefined : grant
  const pending = delivery.snapshot.deliveries.filter((d) => d.recipient === agent.id && isOpenDelivery(d))
  const busy = pending.some((d) => d.status === 'running' || d.reason === 'claimed')
  const mailbox = agent.provider === 'mailbox'
  const status = displayState(
    agent,
    delivery.snapshot.settings.paused || !!delivery.snapshot.pausedAgents?.includes(agent.id),
    busy,
    ['unavailable', 'signed-out'].includes(delivery.snapshot.authStatus)
  )
  return {
    agent,
    temporary,
    status,
    mailbox,
    count: pending.length,
    provider: temporary?.requested.provider ?? (mailbox ? words.value.external : words.value.claude)
  }
}
const rows = computed(() => store.recipients.map(entry))
const providers = computed(() => [...new Set(rows.value.map((row) => row.provider))])
const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  return rows.value
    .filter(
      ({ agent, provider: source }) =>
        (!provider.value || source === provider.value) &&
        [agent.name, agent.id, agent.description, ...(agent.capabilities ?? [])].some((s) =>
          s.toLowerCase().includes(q)
        )
    )
    .sort((a, b) => sort.value * a.agent.name.localeCompare(b.agent.name))
})
function edit() {
  const row = details.value
  if (!row) return
  selected.value = ''
  if (row.temporary) emit('promote', row.temporary)
  else emit('edit', row.agent.id)
}
function write() {
  const actor = 'agent:' + selected.value
  selected.value = ''
  emit('write', actor)
}
</script>
<template>
  <div class="agent-directory">
    <div class="control-row controls">
      <span class="search-field">
        <input
          ref="searchField"
          type="search"
          v-model="query"
          :aria-label="words.search"
          :placeholder="words.search"
          :aria-keyshortcuts="searchKey.shortcuts"
        />
        <kbd v-if="!query" class="key-hint field-key" aria-hidden="true">{{ searchKey.label }}</kbd>
      </span>
      <select v-model="provider" :aria-label="words.provider">
        <option value="">{{ words.allProviders }}</option>
        <option v-for="name in providers" :key="name">{{ name }}</option>
      </select>
      <button class="button" @click="dialog = 'team'">{{ words.newTeam }}</button>
      <button class="button" @click="dialog = 'matrix'">{{ words.matrix }}</button>
      <button class="button" @click="emit('rights')">{{ t.inbox.view.sections.rights }}</button>
      <button class="button quiet" @click="emit('manage')">{{ t.inbox.view.openProfiles }}</button>
    </div>
    <InboxTeamDialog v-if="dialog" :mode="dialog" @close="dialog = undefined" />
    <InboxDataTable>
      <thead>
        <tr>
          <th :aria-sort="sort === 1 ? 'ascending' : 'descending'">
            <button type="button" :aria-label="words.sort" @click="sort = -sort">{{ words.agent }} ↕</button>
          </th>
          <th>{{ words.provider }}</th>
          <th>{{ words.activation }}</th>
          <th>{{ words.status }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in visible" :key="row.agent.id">
          <td>
            <button type="button" @click="selected = row.agent.id">
              <InboxAgentMark :id="row.agent.id" :mailbox="row.mailbox" />{{ row.agent.name }}
            </button>
            <small>{{ row.agent.description }}</small>
            <small v-if="row.temporary">{{ words.temporary }}</small>
          </td>
          <td>{{ row.provider }}</td>
          <td>{{ row.mailbox ? words.mailbox : t.inbox.involvement[row.agent.activation] }}</td>
          <td><span class="state" :data-state="row.status">{{ words.availability[row.status] }}</span></td>
        </tr>
      </tbody>
    </InboxDataTable>
    <p v-if="!visible.length">{{ t.inbox.noMatches }}</p>
    <ModalDialog
      v-if="details"
      class="modal-dialog agent-detail"
      aria-labelledby="agent-title"
      return-focus
      @close="selected = ''"
    >
      <header class="dialog-heading">
        <h1 id="agent-title">
          <InboxAgentMark :id="details.agent.id" :mailbox="details.mailbox" />{{ details.agent.name }}
        </h1>
        <button class="button quiet" :aria-label="words.close" @click="selected = ''"><AppIcon name="close" /></button>
      </header>
      <section>
        <p class="meta">@{{ details.agent.id }} · {{ details.provider }}</p>
        <p>{{ details.agent.description }}</p>
        <dl>
          <dt>{{ words.status }}</dt>
          <dd>{{ words.availability[details.status] }}</dd>
          <dt>{{ words.capability }}</dt>
          <dd>{{ words.capabilities[details.agent.capabilityProfile] }}</dd>
          <dt>{{ words.abilities }}</dt>
          <dd>{{ details.agent.capabilities?.join(', ') || '–' }}</dd>
          <dt>{{ words.targets }}</dt>
          <dd>{{ details.agent.allowedTargets.join(', ') || '–' }}</dd>
          <dt>{{ words.work }}</dt>
          <dd>{{ details.count }}</dd>
        </dl>
      </section>
      <footer class="control-row">
        <button class="button" @click="edit">{{ details.temporary ? words.promote : words.edit }}</button>
        <button class="button primary" :disabled="details.status === 'disabled'" @click="write">
          {{ t.inbox.newChat }}
        </button>
      </footer>
    </ModalDialog>
  </div>
</template>
<style scoped>
.agent-directory {
  overflow: auto;
  flex: 1;
  padding: 20px var(--page-inline);
}
input,
select {
  min-width: 0;
  max-width: 100%;
  font: inherit;
  padding-block: 8px;
  color: var(--text);
  background-color: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}
.search-field {
  flex: 1 1 152px;
  max-width: min(100%, 260px);
}
input[type='search'] {
  width: 100%;
  padding-right: 64px;
}
@container inbox (max-width:900px) {
  .controls {
    gap: 6px;
    font-size: var(--text-m);
  }
  .controls .button {
    padding-inline: 7px;
    font-size: inherit;
  }
}
.state {
  color: var(--muted);
  font-weight: 600;
}
.state::before {
  display: inline-block;
  width: 6px;
  height: 6px;
  content: '';
  margin-right: 5px;
  border-radius: var(--radius-round);
  background: currentColor;
}
.state[data-state='busy'] {
  color: var(--blue);
}
.state[data-state='offline'] {
  color: var(--red);
}
.agent-detail {
  width: min(480px, calc(100vw - 24px));
  padding: 0;
  overflow-wrap: anywhere;
}
h1 {
  font-size: var(--text-l);
  margin: 0;
}
header,
footer {
  padding: 14px 20px;
}
footer {
  justify-content: flex-end;
  border-top: 1px solid var(--line);
}
section {
  padding: 16px 20px;
  background: var(--base);
}
.meta,
dt {
  color: var(--muted);
}
dl {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 10px 20px;
}
dd {
  margin: 0;
}
@container inbox (max-width:560px) {
  .agent-directory {
    padding: 12px;
  }
}
</style>
