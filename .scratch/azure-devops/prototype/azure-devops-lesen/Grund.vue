<script setup lang="ts">
/** Warum ein Zugriff nicht ging, als Wort; dazu der Befehl, wenn ihn der Nutzer selbst ausführen kann. */
import { computed } from 'vue'
import type { Reason } from './daten'
import { useTexte } from './texte'

const props = defineProps<{ reason: Reason }>()
const t = useTexte()
const commands: Partial<Record<Reason, string>> = {
  'extension-missing': 'az extension add --name azure-devops',
  'signed-out': 'az login'
}
const command = computed(() => commands[props.reason])
const calm = computed(() => props.reason === 'cancelled')
</script>

<template>
  <p class="reason" :class="{ calm }" :role="calm ? 'status' : 'alert'">
    <span>{{ t.reasons[reason] }}</span>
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
