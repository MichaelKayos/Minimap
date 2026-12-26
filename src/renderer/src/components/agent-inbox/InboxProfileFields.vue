<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { agentSymbols, agentAccents, type InboxMark } from '../../../../shared/agent-inbox/view-memory'
import { inboxActivations, type InboxProfileFields } from '../../../../shared/agent-inbox/profile-edit'
import type { SessionTemplate } from '../../../../shared/workflow/templates'
import { providerLimits } from '../../agent-inbox/profiles'
import { offeredCapabilities } from '../../../../shared/agent-inbox/profile-fields'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'

import InboxOllamaModel from './InboxOllamaModel.vue'
import InboxProfileRuntime from './InboxProfileRuntime.vue'
const props = defineProps<{ id: string; targets: { value: string; label: string }[]; templates: SessionTemplate[] }>()
const fields = defineModel<InboxProfileFields>({ required: true })
const t = useInboxProfileMessages()
const mark = defineModel<InboxMark>('mark', { required: true })
const strategy = ref<'me' | 'selected' | 'all'>(
  fields.value.allowedTargets.length === 1 && fields.value.allowedTargets[0] === 'human:owner' ? 'me' : 'selected'
)
const mailbox = computed(() => fields.value.provider === 'mailbox')
const limits = computed(() => providerLimits(fields.value, t.value))
const capabilityChoices = computed(() => offeredCapabilities(fields.value.provider))
// Bietet der neue Anbieter das gewählte Recht nicht an, gilt das nächstkleinere.
watch(
  capabilityChoices,
  (offered) => {
    if (!offered.includes(fields.value.capabilityProfile))
      fields.value.capabilityProfile = offered.at(-1) ?? 'read-only'
  },
  { immediate: true }
)
const abilities = ref((fields.value.capabilities ?? []).join(', '))
function capabilities() {
  fields.value.capabilities = Array.from(new Set(abilities.value.split(/[,\s]+/).filter(Boolean)))
}
function changeTargets() {
  if (strategy.value === 'me') fields.value.allowedTargets = ['human:owner']
  else if (strategy.value === 'all') fields.value.allowedTargets = props.targets.map((entry) => entry.value)
}
</script>

<template>
  <div class="fields">
    <div class="pair">
      <label class="field">
        <span class="caption">{{ t.inboxProfile.name }}</span>
        <input v-model="fields.name" type="text" maxlength="1000" required autofocus />
      </label>
      <label class="field">
        <span class="caption">{{ t.inboxProfile.id }}</span>
        <input class="id" :value="id" type="text" readonly />
      </label>
    </div>
    <label class="field">
      <span class="caption">{{ t.inboxProfile.description }}</span>
      <input v-model="fields.description" type="text" maxlength="1000" />
    </label>
    <label class="field"
      ><span class="caption">{{ t.inboxProfile.abilities }}</span
      ><input type="text" v-model="abilities" @input="capabilities"
    /></label>
    <div class="pair">
      <label class="field"
        ><span class="caption">{{ t.inboxProfile.symbol }}</span>
        <select v-model="mark.symbol">
          <option v-for="symbol in agentSymbols" :key="symbol" :value="symbol">{{ symbol }}</option>
        </select>
      </label>
      <label class="field"
        ><span class="caption">{{ t.inboxProfile.color }}</span>
        <select v-model="mark.accent">
          <option v-for="key in agentAccents" :key="key" :value="key">{{ t.inboxProfile.accent[key] }}</option>
        </select>
      </label>
    </div>
    <label class="field"
      ><span class="caption">{{ t.inboxProfile.provider }}</span>
      <select v-model="fields.provider" @change="fields.model = 'default'">
        <option value="mailbox">{{ t.inboxProfile.mailbox }}</option>
        <option value="claude-code">{{ t.inboxProfile.claude }}</option>
        <option value="codex">{{ t.providerSettings.codex }}</option>
        <option value="gemini">{{ t.providerSettings.gemini }}</option>
        <option value="ollama">{{ t.providerSettings.ollama }}</option>
      </select>
    </label>
    <InboxOllamaModel v-if="fields.provider === 'ollama'" v-model="fields.model" />
    <p>{{ t.inboxProfile.reviewHint }}</p>
    <p v-if="mailbox">{{ t.inboxProfile.external }} · {{ t.inboxProfile.mailbox }}</p>
    <template v-else>
      <label class="field">
        <span class="caption">{{ t.inboxProfile.prompt }}</span>
        <textarea v-model="fields.body" rows="4" maxlength="65536" />
      </label>
      <InboxProfileRuntime v-model="fields" :templates="templates" />
      <fieldset>
        <legend class="caption">{{ t.inboxProfile.activation }}</legend>
        <div class="radio-row">
          <label v-for="activation in inboxActivations" :key="activation" class="check-toggle">
            <input v-model="fields.activation" type="radio" name="inbox-activation" :value="activation" />
            {{ t.inbox.involvement[activation] }}
          </label>
        </div>
      </fieldset>
      <fieldset>
        <legend class="caption">{{ t.inboxProfile.capability }}</legend>
        <div class="radio-row">
          <label v-for="capability in capabilityChoices" :key="capability" class="check-toggle">
            <input v-model="fields.capabilityProfile" type="radio" name="inbox-capability" :value="capability" />
            {{ t.inboxProfile.capabilities[capability] }}
          </label>
        </div>
        <p v-if="limits.length" class="meta" data-provider-limits>{{ limits.join(' · ') }}</p>
      </fieldset>
    </template>
    <label class="field"
      ><span class="caption">{{ t.inboxProfile.team }}</span>
      <select v-model="strategy" name="communication" @change="changeTargets">
        <option v-for="key in ['me', 'selected', 'all'] as const" :key="key" :value="key">
          {{ t.inboxProfile[key] }}
        </option>
      </select>
    </label>
    <fieldset v-if="strategy === 'selected'">
      <legend class="caption">{{ t.inboxProfile.targets }}</legend>
      <div class="target-list">
        <label v-for="target in targets" :key="target.value" class="check-toggle">
          <input v-model="fields.allowedTargets" type="checkbox" :value="target.value" />
          {{ target.label }}
        </label>
      </div>
    </fieldset>
  </div>
</template>

<style scoped>
.fields {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.pair {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.id {
  font-family: var(--mono);
}

textarea {
  min-height: 90px;
  resize: vertical;
}

fieldset {
  display: grid;
  gap: 4px;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: 4px;
  padding: 0;
}

.radio-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
}

.target-list {
  display: grid;
  gap: 2px;
  max-height: 210px;
  overflow: auto;
  padding: 4px;
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}

.target-list label {
  min-height: 30px;
  padding-inline: 8px;
  border-radius: var(--radius-s);
}

.target-list label:hover {
  background: var(--hover);
}
</style>
