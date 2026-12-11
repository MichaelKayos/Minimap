<script setup lang="ts">
import { onMounted } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSetupApprovalStore } from '../../stores/setup-approval'

/**
 * In „Workflow konfigurieren › Worktrees“: die Befehle der Vorbereitung, die
 * der Nutzer für diesen Ordner zugelassen hat (Q34), mit „Zustimmung
 * entziehen“ (worktree-management/19). Wirkt sofort, nicht erst mit „Speichern“.
 */
const t = useMessages()
const approval = useSetupApprovalStore()
onMounted(() => void approval.load())
</script>

<template>
  <div v-if="approval.commands" class="setup-approval field">
    <span class="caption">{{ t.workflow.config.setupApproval }}</span>
    <pre class="setup-commands">{{ approval.commands.join('\n') }}</pre>
    <div>
      <button type="button" class="button" @click="approval.revoke()">
        {{ t.workflow.config.revokeSetupApproval }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.setup-commands {
  margin: 0;
  font: var(--text-s) / 1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
