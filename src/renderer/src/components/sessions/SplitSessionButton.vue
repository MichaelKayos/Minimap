<script setup lang="ts">
import { useId } from 'vue'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { useDragStore } from '../../stores/drag'
import { useViewStore } from '../../stores/view'

/** Öffnet das Popup mit dem Raster. Ist schon geteilt, gibt es keine dritte Hälfte. */
const props = defineProps<{ /** Noch ohne Session: steht da, ausgegraut. */ disabled?: boolean }>()
const drag = useDragStore()
const mainView = useViewStore()
const t = useMessages()
const reasonId = useId()

function open(): void {
  if (!mainView.splitView.second) drag.openPicker()
}
</script>

<template>
  <!--
    Schon geteilt: nur „aria-disabled“. So bleibt der Knopf per Tastatur
    erreichbar und nennt den Grund (U25).
  -->
  <button
    type="button"
    class="button split-session"
    :title="
      mainView.splitView.second
        ? t.environment.split.alreadySplit
        : shortcut.titled(t.environment.split.openBeside, 'openBeside')
    "
    :aria-label="t.environment.split.beside"
    :aria-describedby="mainView.splitView.second ? reasonId : undefined"
    aria-haspopup="dialog"
    :aria-expanded="drag.picker === 'open'"
    :aria-disabled="!!mainView.splitView.second || undefined"
    :disabled="props.disabled"
    @click="open"
  >
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2" y="3" width="12" height="10" rx="1.5" />
      <path d="M8 3v10" />
    </svg>
    <span class="label">{{ t.environment.split.beside }}</span>
    <span v-if="mainView.splitView.second" :id="reasonId" class="visually-hidden">{{
      t.environment.split.alreadySplit
    }}</span>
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

.button.split-session[aria-disabled='true'] {
  color: var(--muted);
  opacity: 0.48;
  cursor: default;
}

.button.split-session[aria-disabled='true']:hover {
  border-color: var(--line);
  background: var(--surface);
}

@container (max-width: 310px) {
  .split-session .label {
    display: none;
  }
}

@container (max-width: 390px) {
  .split-session:is(:disabled, [aria-disabled='true']) .label {
    display: none;
  }
}
</style>
