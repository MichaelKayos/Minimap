<script setup lang="ts">
/**
 * Die Rollenwahl in „Neue Session“ und im nativen Team: die Vorgaben des Anbieters von `agent-directory`, ohne ihn
 * die des Kerns (erweiterungen/26, `useAgentDefaults`). Das Modell ist die `id` der Vorgabe, `''` ohne Rolle.
 */
import { computed } from 'vue'
import { useAgentDefaults } from '../../composables/use-agent-defaults'
import { useMessages } from '../../composables/use-i18n'

const role = defineModel<string>({ required: true })
defineProps<{ disabled?: boolean }>()
const t = useMessages()
const { defaults, find } = useAgentDefaults()
const chosen = computed(() => find(role.value))
</script>
<template>
  <div class="role-choice">
    <label class="field">
      <span class="caption">{{ t.sessionDialogs.agentRole }}</span>
      <select v-model="role" name="default-agent" :disabled="disabled">
        <option value="">{{ t.sessionDialogs.noAgentRole }}</option>
        <option v-for="one in defaults" :key="one.id" :value="one.id" :lang="one.lang">{{ one.title }}</option>
      </select>
    </label>
    <template v-if="chosen">
      <small :lang="chosen.lang">{{ chosen.summary }}</small>
      <details :key="chosen.id">
        <summary>{{ t.sessionDialogs.roleDetails }}</summary>
        <span :lang="chosen.lang">{{ chosen.instructions }}</span>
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
