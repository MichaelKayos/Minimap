<script setup lang="ts">
/** Die Optionen einer Frage in der Karte des nativen Chats (native-agent-sessions/47); die gewählte mit Statuswort. */
import type { FrameItem } from '../../../../shared/interactions/frame'

defineProps<{ options: FrameItem['question']['options']; draft: FrameItem['draft']; chosenWord: string }>()
</script>

<template>
  <ul class="options">
    <li v-for="option in options" :key="option.id" :class="{ chosen: option.id === draft }">
      <span dir="auto">{{ option.label }}</span>
      <span v-if="option.id === draft" class="status-word"> · {{ chosenWord }}</span>
    </li>
  </ul>
</template>

<style scoped>
.options {
  margin: 0;
  padding-inline-start: 18px;
}

.chosen {
  font-weight: 600;
}
</style>
