<script setup lang="ts">
/**
 * Ein Interaktionsblock im Verlauf (native-agent-sessions/47): die Ansicht der Erweiterung, die Interaktionen im
 * Chat bietet (`nativeChat.block`); läuft keine, bleibt die Textalternative stehen.
 */
import type { NativeBlock } from '../../../../shared/sessions/native-blocks'
import { usePluginSlotsStore } from '../../stores/plugin-slots'

defineProps<{ block: Extract<NativeBlock, { type: 'interaction' }> }>()
const slots = usePluginSlotsStore()
</script>
<template>
  <component :is="slots.nativeChat.block" v-if="slots.nativeChat" :block="block" />
  <p v-else data-find-text dir="auto">{{ block.alt }}</p>
</template>
<style scoped>
p {
  white-space: pre-wrap;
  margin: 0;
}
</style>
