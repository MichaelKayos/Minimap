<script setup lang="ts">
import { defaultAgents, type DefaultAgent } from '../../../../shared/agent-inbox/profile-presets'
import { useMessages } from '../../composables/use-i18n'

const role = defineModel<DefaultAgent | ''>({ required: true })
defineProps<{ disabled?: boolean }>()
const t = useMessages()
</script>
<template>
  <div class="role-choice">
    <label class="field">
      <span class="caption">{{ t.inboxProfile.defaultAgent }}</span>
      <select v-model="role" name="default-agent" :disabled="disabled">
        <option value="">{{ t.inboxProfile.noAgent }}</option>
        <option v-for="key in defaultAgents" :key="key" :value="key">{{ t.inboxProfile.presets[key][0] }}</option>
      </select>
    </label>
    <template v-if="role">
      <small>{{ t.inboxProfile.roleSummary[role] }}</small>
      <details :key="role">
        <summary>{{ t.inboxProfile.roleDetails }}</summary>
        {{ t.inboxProfile.presets[role][1] }}
      </details>
    </template>
  </div>
</template>
<style scoped>
.role-choice {
  grid-column: 1/-1;
  display: grid;
  gap: 6px;
  min-width: 0;
}
select {
  width: 100%;
}
small,
details {
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
}
summary {
  color: var(--accent);
  cursor: pointer;
}
</style>
