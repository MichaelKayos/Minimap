<script setup lang="ts">
/** Warum ein Zugriff nicht ging, als Wort; dazu der Befehl, wenn ihn der Nutzer selbst ausführen kann. */
import { computed } from 'vue'
import type { FetchReason } from '../../../../shared/azure-devops/backlog'
import type { ConnectionReason } from '../../../../shared/azure-devops/reasons'
import { useAzureMessages } from '../../composables/use-azure-messages'

type Reason = ConnectionReason | Exclude<FetchReason, 'fetching'>
const props = defineProps<{ reason: Reason }>()
const t = useAzureMessages()
const COMMANDS: Partial<Record<Reason, string>> = {
  'extension-missing': 'az extension add --name azure-devops',
  'signed-out': 'az login'
}
const command = computed(() => COMMANDS[props.reason])
/** Abgebrochen hat der Nutzer selbst: Das ist kein Fehler. */
const calm = computed(() => props.reason === 'cancelled')
</script>

<template>
  <p class="reason" :class="{ calm }" :role="calm ? 'status' : 'alert'">
    <span>{{ t.azureDevOps.reasons[reason] }}</span>
    <code v-if="command">{{ command }}</code>
  </p>
</template>

<style scoped>
.reason {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin: 0;
  color: var(--red);
}
.reason.calm {
  color: var(--muted);
}
code {
  color: var(--text);
  font-family: var(--mono);
  user-select: all;
}
</style>
