<script setup lang="ts">
import { onMounted } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSetupApprovalStore } from '../../stores/setup-approval'
import SettingsRow from '../settings/SettingsRow.vue'

/**
 * Unter „Worktrees“ im Abschnitt „Workflow › Board“ der Einstellungen: die Befehle der Vorbereitung, die der Nutzer
 * für diesen Ordner zugelassen hat (Q34), mit „Zustimmung entziehen“ in der Zeile (worktree-management/19). Wirkt
 * sofort.
 */
const t = useMessages()
const approval = useSetupApprovalStore()
onMounted(() => void approval.load())
</script>

<template>
  <div v-if="approval.commands" class="setup-approval">
    <SettingsRow :label="t.workflow.config.setupApproval" setting="setup-approval" group>
      <button type="button" class="button" @click="approval.revoke()">
        {{ t.workflow.config.revokeSetupApproval }}
      </button>
    </SettingsRow>
    <pre class="setup-commands">{{ approval.commands.join('\n') }}</pre>
  </div>
</template>

<style scoped>
/* Der Befehl in Mono unter seiner Zeile. */
.setup-commands {
  margin: 6px 0 0;
  font: var(--text-s) / 1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
