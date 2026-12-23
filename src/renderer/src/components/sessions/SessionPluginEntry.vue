<script setup lang="ts">
/**
 * Der Eintrag einer Erweiterung im Kopf einer Session (agent-driven-interactions/34, `terminalSession.header`; die
 * Interaktionsseiten: ihre Entscheidung). Läuft keine Erweiterung, die einen bietet, fehlt er.
 */
import type { SessionId } from '../../../../shared/brands'
import { usePluginSlotsStore } from '../../stores/plugin-slots'

defineProps<{ sessionId: SessionId }>()
const slots = usePluginSlotsStore()
</script>

<template>
  <component :is="slots.terminalSession.header" v-if="slots.terminalSession" :session-id="sessionId" />
</template>
