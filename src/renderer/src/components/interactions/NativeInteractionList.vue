<script setup lang="ts">
/**
 * Die Interaktionen einer Session am Ende des nativen Verlaufs (native-agent-sessions/47, `nativeChat.items`, Q9):
 * jede einmal, ohne die schon als Block verankerten. Eine neu eintreffende erscheint hier, ohne den Fokus zu nehmen.
 */
import { computed } from 'vue'
import { chatItems, kindOf } from '../../interactions/chat-binding'
import { useInteractionsStore } from '../../stores/interactions'
import NativeInteractionCard from './NativeInteractionCard.vue'

const props = defineProps<{ sessionId: string; anchored: readonly string[] }>()
const store = useInteractionsStore()
const shown = computed(() => chatItems(store.items, props.sessionId, new Set(props.anchored)))
</script>
<template>
  <div v-if="shown.length" class="native-interactions">
    <NativeInteractionCard v-for="item in shown" :key="item.interactionId" :item="item" :kind="kindOf(item)" />
  </div>
</template>
<style scoped>
.native-interactions {
  display: grid;
  gap: 12px;
}
</style>
