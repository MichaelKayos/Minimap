<script setup lang="ts">
import { profilePresets, type ProfilePreset } from '../../../../shared/agent-inbox/profile-presets'
import type { InboxProfileFields } from '../../../../shared/agent-inbox/profile-edit'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
const t = useInboxProfileMessages()
const fields = defineModel<InboxProfileFields>({ required: true })
const preset = defineModel<ProfilePreset | ''>('preset', { required: true })
</script>
<template>
  <div class="preset">
    <label
      >{{ t.inboxProfile.name }}<input name="agent-name" type="text" v-model="fields.name" maxlength="1000" autofocus
    /></label>
    <label
      >{{ t.inboxProfile.template
      }}<select name="agent-preset" v-model="preset">
        <option value="">{{ t.inboxProfile.none }}</option>
        <option v-for="(_, key) in profilePresets" :key="key" :value="key">
          {{ t.inboxProfile.presets[key][0] }}
        </option>
      </select></label
    >
    <label
      >{{ t.inboxProfile.provider
      }}<select name="agent-provider" v-model="fields.provider" @change="fields.model = 'default'">
        <option value="claude-code">{{ t.inboxProfile.claude }}</option>
        <option value="codex">{{ t.providerSettings.codex }}</option>
        <option value="gemini">{{ t.providerSettings.gemini }}</option>
        <option value="ollama">{{ t.providerSettings.ollama }}</option>
        <option value="mailbox">{{ t.inboxProfile.external }}</option>
      </select></label
    >
    <label v-if="fields.provider !== 'mailbox'"
      >{{ t.inboxProfile.activation
      }}<select name="agent-activation" v-model="fields.activation">
        <option v-for="key in ['manual', 'addressed', 'disabled'] as const" :key="key" :value="key">
          {{ t.inbox.involvement[key] }}
        </option>
      </select></label
    >
    <p v-else>{{ t.inboxProfile.mailbox }}</p>
  </div>
</template>
<style scoped>
.preset,
.preset label {
  display: grid;
  gap: 8px;
  min-width: 0;
}
.preset {
  gap: 16px;
}
.preset label {
  color: var(--muted);
  font-size: var(--text-m);
}
.preset input,
.preset select {
  width: 100%;
  min-height: 36px;
  color: var(--text);
  background-color: var(--inset);
  padding-block: 8px;
  padding-inline-start: 10px;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
}
</style>
