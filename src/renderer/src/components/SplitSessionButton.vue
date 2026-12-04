<script setup lang="ts">
import { appShortcut as shortcut } from '../app/shortcut'
import { useMessages } from '../i18n'
import { useTerminalsStore } from '../stores/terminals'

/** Öffnet das Popup mit dem Raster. Ist schon geteilt, gibt es keine dritte Hälfte. */
const props = defineProps<{ /** Noch ohne Session: steht da, ausgegraut. */ disabled?: boolean }>()
const terminals = useTerminalsStore()
const t = useMessages()
</script>

<template>
  <button
    type="button"
    class="button split-session"
    :title="terminals.splitView.second ? t.environment.split.alreadySplit : shortcut.titled(t.environment.split.openBeside, 'openBeside')"
    :aria-label="t.environment.split.beside"
    aria-haspopup="dialog"
    :aria-expanded="terminals.picker === 'open'"
    :disabled="props.disabled || !!terminals.splitView.second"
    @click="terminals.openPicker()"
  >
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2" y="3" width="12" height="10" rx="1.5" />
      <path d="M8 3v10" />
    </svg>
    <span>{{ t.environment.split.beside }}</span>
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
