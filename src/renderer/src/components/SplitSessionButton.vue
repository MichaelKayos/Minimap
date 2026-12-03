<script setup lang="ts">
import { useTerminalsStore } from '../stores/terminals'

/** Öffnet das Popup mit dem Raster. Ist schon geteilt, gibt es keine dritte Hälfte. */
const terminals = useTerminalsStore()
</script>

<template>
  <button
    type="button"
    class="button split-session"
    :title="terminals.splitView.second ? 'Es sind bereits zwei Hälften geöffnet.' : 'Eine Session daneben öffnen'"
    aria-label="Daneben"
    aria-haspopup="dialog"
    :aria-expanded="terminals.picker === 'open'"
    :disabled="!!terminals.splitView.second"
    @click="terminals.openPicker()"
  >
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2" y="3" width="12" height="10" rx="1.5" />
      <path d="M8 3v10" />
    </svg>
    <span>Daneben</span>
  </button>
</template>

<style scoped>
/* Rechts in der Kopfzeile, auch wenn sonst nichts rechts steht. */
.split-session {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 5px;
}

svg {
  flex: none;
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
}

@container (max-width: 310px) {
  .split-session span { display: none; }
}

@container (max-width: 390px) {
  .split-session:disabled span { display: none; }
}
</style>
