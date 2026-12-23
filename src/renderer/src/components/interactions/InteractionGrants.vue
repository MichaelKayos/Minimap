<script setup lang="ts">
/**
 * Die Freigaben einer eigenen Seite im Fuß des Rahmens: Dateien (Ticket 10) und Netzaufrufe (Ticket 35). Beide
 * wirken ab dem nächsten Laden; eine Entscheidung meldet `decided`, und der Rahmen lädt die Seite neu.
 */
import type { FrameItem } from '../../../../shared/interactions/frame'
import InteractionFiles from './InteractionFiles.vue'
import InteractionNetwork from './InteractionNetwork.vue'

defineProps<{ item: FrameItem; locked: boolean; guest?: string | false | undefined }>()
const emit = defineEmits<{ decided: [] }>()
</script>

<template>
  <InteractionFiles class="files" :item="item" :locked="locked" :guest="guest" @decided="emit('decided')" />
  <InteractionNetwork class="files" :item="item" :locked="locked" :guest="guest" @decided="emit('decided')" />
</template>

<style scoped>
.files {
  width: 100%;
}
</style>
