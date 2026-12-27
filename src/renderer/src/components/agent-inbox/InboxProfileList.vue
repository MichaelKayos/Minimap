<script setup lang="ts">
import type { InboxDiagnostic } from '../../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import {
  invalidProfileName,
  modelName,
  profileProblem,
  providerName,
  repairableProfile
} from '../../agent-inbox/profiles'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'

defineProps<{ profiles: AgentProfile[]; diagnostics: InboxDiagnostic[]; busy: boolean }>()
defineEmits<{ edit: [id: string] }>()

const t = useInboxProfileMessages()
</script>

<template>
  <ul class="agent-list compact-list">
    <li v-for="profile in profiles" :key="profile.id" class="agent-row">
      <span class="name">{{ profile.name }} <span class="id">{{ profile.id }}</span></span>
      <span class="facts">
        <span v-if="profile.description">{{ profile.description }}</span>
        <span :class="{ 'fact-separator': profile.description }">{{
          profile.provider === 'mailbox'
            ? t.inboxProfile.external
            : t.inboxProfile.providerModel(providerName(profile.provider, t), modelName(profile, t))
        }}</span>
        <span class="fact-separator">{{
          profile.provider === 'mailbox' ? t.inboxProfile.mailbox : t.inbox.involvement[profile.activation]
        }}</span>
        <span class="fact-separator">{{ t.inboxProfile.capabilities[profile.capabilityProfile] }}</span>
      </span>
      <button class="button edit" type="button" :disabled="busy" @click="$emit('edit', profile.id)">
        {{ t.inboxProfile.edit }}
      </button>
    </li>
    <li v-for="problem in diagnostics" :key="problem.entry" class="agent-row">
      <span class="name">{{ invalidProfileName(problem.entry) }}</span>
      <span class="facts">
        <span class="invalid">{{ t.inboxProfile.invalid }}</span>
        <span class="fact-separator">{{ profileProblem(problem.reason, t) }}</span>
      </span>
      <button
        v-if="repairableProfile(problem)"
        class="button edit"
        type="button"
        :disabled="busy"
        @click="$emit('edit', invalidProfileName(problem.entry))"
      >
        {{ t.inboxProfile.edit }}
      </button>
    </li>
  </ul>
</template>

<style scoped>
.agent-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 2px 12px;
  padding: 8px;
  border-radius: var(--radius-s);
}

.agent-row:hover {
  background: var(--hover);
}

.name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.id {
  margin-inline-start: 6px;
  color: var(--muted);
  font: 400 var(--text-s) var(--mono);
}

.facts {
  grid-column: 1;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.fact-separator::before {
  margin-inline: 6px;
  content: '·';
}

.edit {
  grid-column: 2;
  grid-row: 1 / span 2;
  min-height: 28px;
  padding: 2px 10px;
  font-size: var(--text-s);
}

.invalid {
  color: var(--red);
  font-weight: 600;
}
</style>
