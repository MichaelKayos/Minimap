<script setup lang="ts">
import { useTerminalsStore } from '../stores/terminals'

/** Öffnet das Popup mit dem Raster. Ist schon geteilt, gibt es keine dritte Hälfte. */
const terminals = useTerminalsStore()
</script>

<template>
  <button
    type="button"
    class="button split-session"
    title="Eine Session daneben öffnen"
    :disabled="!!terminals.splitView.second"
    @click="terminals.openPicker()"
  >
    ◫ Daneben
  </button>
</template>

<style scoped>
/* Rechts in der Kopfzeile, auch wenn sonst nichts rechts steht. */
.split-session {
  flex-shrink: 0;
}
</style>
