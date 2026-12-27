<script setup lang="ts">
/**
 * Das Profil eines Agenten aus dem Agentenverzeichnis. Hier steht auch seine Pause (app-rahmen/88): wie früher nur
 * für Profile, die Minimap startet, nicht für ein Postfach oder einen temporären Zugriff.
 */
import { computed } from 'vue'
import type { InboxGrant } from '../../../../shared/agent-inbox/access'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { providerLimits, type displayState } from '../../agent-inbox/profiles'
import { useInboxPause } from '../../composables/use-inbox-pause'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InboxAgentMark from './InboxAgentMark.vue'

const props = defineProps<{
  row: {
    agent: AgentProfile
    temporary: InboxGrant | undefined
    status: ReturnType<typeof displayState>
    mailbox: boolean
    count: number
    provider: string
  }
}>()
const emit = defineEmits<{ close: []; edit: []; write: [] }>()
const t = useInboxProfileMessages()
const words = computed(() => t.value.inboxProfile)
const { busy: pausing, failed: pauseFailed, agentPaused, toggleAgent } = useInboxPause()
const pausable = computed(() => !props.row.mailbox && !props.row.temporary)
</script>
<template>
  <ModalDialog class="modal-dialog agent-detail" aria-labelledby="agent-title" return-focus @close="emit('close')">
    <header class="dialog-heading">
      <h1 id="agent-title"><InboxAgentMark :id="row.agent.id" :mailbox="row.mailbox" />{{ row.agent.name }}</h1>
      <button class="button quiet" :aria-label="words.close" @click="emit('close')"><AppIcon name="close" /></button>
    </header>
    <section>
      <p class="meta">@{{ row.agent.id }} · {{ row.provider }}</p>
      <p>{{ row.agent.description }}</p>
      <dl>
        <dt>{{ words.status }}</dt>
        <dd>{{ words.availability[row.status] }}</dd>
        <dt>{{ words.capability }}</dt>
        <dd>{{ [words.capabilities[row.agent.capabilityProfile], ...providerLimits(row.agent, t)].join(' · ') }}</dd>
        <dt>{{ words.abilities }}</dt>
        <dd>{{ row.agent.capabilities?.join(', ') || '–' }}</dd>
        <dt>{{ words.targets }}</dt>
        <dd>{{ row.agent.allowedTargets.join(', ') || '–' }}</dd>
        <dt>{{ words.work }}</dt>
        <dd>{{ row.count }}</dd>
      </dl>
    </section>
    <footer class="control-row">
      <span v-if="pauseFailed" role="alert">{{ t.inbox.delivery.commandFailed }}</span>
      <button v-if="pausable" class="button" data-agent-pause :disabled="pausing" @click="toggleAgent(row.agent.id)">
        {{ agentPaused(row.agent.id) ? t.inbox.view.resume : t.inbox.view.pause }}
      </button>
      <button class="button" @click="emit('edit')">{{ row.temporary ? words.promote : words.edit }}</button>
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
