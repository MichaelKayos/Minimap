<script setup lang="ts">
/** Die Rückfrage vor etwas, das am Rechner sofort wirkt; sie nimmt den Platz des unteren Randes ein. */
import { useRemoteText } from '../composables/use-remote-text'

defineProps<{ question: string; action: string; locked: boolean }>()
defineEmits<{ confirm: []; cancel: [] }>()
const t = useRemoteText()
</script>

<template>
  <div class="dock choice" role="group" :aria-label="question">
    <p>{{ question }}</p>
    <button type="button" class="button" @click="$emit('cancel')">{{ t.cancel }}</button>
    <button type="button" class="button primary" :disabled="locked" @click="$emit('confirm')">{{ action }}</button>
  </div>
</template>
