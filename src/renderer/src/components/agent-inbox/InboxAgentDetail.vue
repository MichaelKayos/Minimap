<script setup lang="ts">
/**
 * Das Profil eines Agenten aus dem Agentenverzeichnis. Hier steht auch seine Pause (app-rahmen/88): wie früher nur
 * für Profile, die Minimap startet, nicht für ein Postfach oder einen temporären Zugriff. Ein Minimap-Agent
 * (agents-actors-and-personas/71) zeigt den Status aus seiner Laufzeit und „Warum?“ zum letzten Beschluss; ohne
 * Big-Brain führt „Claude Code anmelden“ zu den Konten. Seine Daten kommen mit der App, darum ohne „Bearbeiten“.
 */
import { computed } from 'vue'
import type { InboxGrant } from '../../../../shared/agent-inbox/access'
import type { AgentOverview } from '../../../../shared/contract/minimap-agents'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { providerLimits, type displayState } from '../../agent-inbox/profiles'
import { INBOX_OWNER } from '../../agent-inbox/threads'
import { useInboxPause } from '../../composables/use-inbox-pause'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InboxAgentMark from './InboxAgentMark.vue'
import InboxAgentWhy from './InboxAgentWhy.vue'

const props = defineProps<{
  row: {
    agent: AgentProfile
    temporary: InboxGrant | undefined
    status: ReturnType<typeof displayState>
    /** Der Stand eines Minimap-Agenten. */
    own: AgentOverview | undefined
    statusText: string
    mailbox: boolean
    count: number
    provider: string
  }
}>()
const emit = defineEmits<{ close: []; edit: []; write: [] }>()
const t = useInboxProfileMessages()
const words = computed(() => t.value.inboxProfile)
const { busy: pausing, failed: pauseFailed, agentPaused, toggleAgent } = useInboxPause()
const pausable = computed(() => !props.row.mailbox && !props.row.temporary && !props.row.own)
const targets = computed(() =>
  props.row.agent.allowedTargets.map((target) => (target === INBOX_OWNER ? words.value.you : target)).join(', ')
)
const actions = useSidebarActions()
function connect(): void {
  emit('close')
  void actions.settings('accounts')
}
</script>
<template>
  <ModalDialog class="modal-dialog agent-detail" aria-labelledby="agent-title" return-focus @close="emit('close')">
    <header class="dialog-heading">
      <h1 id="agent-title"><InboxAgentMark :id="row.agent.id" :mailbox="row.mailbox" />{{ row.agent.name }}</h1>
      <button class="button quiet" :aria-label="words.close" @click="emit('close')"><AppIcon name="close" /></button>
    </header>
    <section>
      <p class="meta">@{{ row.agent.id }} · {{ row.provider }}</p>
      <p v-if="row.agent.description">{{ row.agent.description }}</p>
      <dl>
        <dt>{{ words.status }}</dt>
        <dd data-agent-status>{{ row.statusText }}</dd>
        <dt>{{ words.capability }}</dt>
        <dd>{{ [words.capabilities[row.agent.capabilityProfile], ...providerLimits(row.agent, t)].join(' · ') }}</dd>
        <template v-if="row.agent.capabilities?.length">
          <dt>{{ words.abilities }}</dt>
          <dd>{{ row.agent.capabilities.join(', ') }}</dd>
        </template>
        <template v-if="targets">
          <dt>{{ words.targets }}</dt>
          <dd>{{ targets }}</dd>
        </template>
        <dt>{{ words.work }}</dt>
        <dd>{{ row.count }}</dd>
      </dl>
      <InboxAgentWhy v-if="row.own" :why="row.own.why" />
    </section>
    <footer class="control-row">
      <span v-if="pauseFailed" role="alert">{{ t.inbox.delivery.commandFailed }}</span>
      <button v-if="pausable" class="button" data-agent-pause :disabled="pausing" @click="toggleAgent(row.agent.id)">
        {{ agentPaused(row.agent.id) ? t.inbox.view.resume : t.inbox.view.pause }}
      </button>
      <button v-if="row.own && !row.own.brain" class="button" data-connect-brain @click="connect">
        {{ words.minimapAgent.connect }}
      </button>
      <button v-if="!row.own" class="button" @click="emit('edit')">
        {{ row.temporary ? words.promote : words.edit }}
      </button>
      <button class="button primary" :disabled="row.status === 'disabled'" @click="emit('write')">
        {{ t.inbox.newChat }}
      </button>
    </footer>
  </ModalDialog>
</template>
<style scoped>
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
</style>
