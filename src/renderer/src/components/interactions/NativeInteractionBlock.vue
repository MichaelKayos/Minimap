<script setup lang="ts">
/**
 * Ein Interaktionsblock im nativen Verlauf (native-agent-sessions/47, `nativeChat.block`): die Interaktion mit
 * derselben ID aus dem Stand der Übersicht an der Stelle, an der der Agent sie zeigte. Ohne Stand bleibt die
 * Textalternative; Beispieldaten ersetzen nie fehlende.
 */
import { computed } from 'vue'
import type { NativeBlock } from '../../../../shared/sessions/native-blocks'
import { useInteractionsStore } from '../../stores/interactions'
import NativeInteractionCard from './NativeInteractionCard.vue'

const props = defineProps<{ block: Extract<NativeBlock, { type: 'interaction' }> }>()
const store = useInteractionsStore()
const item = computed(() => store.items.find((one) => one.interactionId === props.block.interactionId))
</script>
<template>
  <NativeInteractionCard v-if="item" :item="item" :kind="block.kind" :anchored="block.interactionVersion" />
  <p v-else class="alt" data-find-text dir="auto">{{ block.alt }}</p>
</template>
<style scoped>
.alt {
  white-space: pre-wrap;
  margin: 0;
}
</style>
