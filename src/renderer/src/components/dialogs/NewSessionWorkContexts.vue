<script setup lang="ts">
/**
 * Arbeitsstand-Zugang über lokales MCP für diesen Start einer Claude-Terminal-Session (M15, Ticket
 * 69). Angeboten nur, wenn der Hauptprozess den MCP-Prozess starten kann; im ausgelieferten Paket
 * fehlt die Wahl ganz, statt still ohne Zugang zu starten. Eine gesetzte Wahl hebt sie dann auf.
 */
import { onMounted, ref } from 'vue'
import type { AgentProviderId } from '../../../../shared/agent-provider'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ providerId: AgentProviderId; disabled: boolean }>()
const chosen = defineModel<boolean | undefined>()
const t = useMessages()
const available = ref(false)

onMounted(async () => {
  available.value = (await api.workContextMcp.available().catch(() => false)) === true
  if (!available.value && chosen.value) chosen.value = undefined
})
</script>

<template>
  <label v-if="available && providerId === 'claude'" class="work-contexts">
    <input v-model="chosen" type="checkbox" :disabled="disabled" />
    {{ t.sessionDialogs.newSession.workContexts }}
  </label>
</template>

<style scoped>
.work-contexts {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
