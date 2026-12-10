<script setup lang="ts">
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { useDragStore } from '../../stores/drag'

/**
 * Öffnet das Popup mit dem Raster neben dem Feld `pane` (sessions/24). Es gibt
 * immer Platz zum Teilen (app-rahmen/38): Der Knopf ist immer bedienbar.
 */
const props = defineProps<{
  /** Das Feld, neben dem die Session aufgeht; ohne: das aktive. */
  pane?: PaneId | undefined
  /** Noch ohne Session: steht da, ausgegraut. */
  disabled?: boolean
}>()
const drag = useDragStore()
const t = useMessages()
</script>

<template>
  <button
    type="button"
    class="button split-session"
    :title="t.environment.split.openBeside"
    :aria-label="t.environment.split.beside"
    aria-haspopup="dialog"
    :aria-expanded="drag.picker === 'open' && (props.pane === undefined || drag.pickerFor?.pane === props.pane)"
    :disabled="props.disabled"
    @click="drag.openPicker(props.pane)"
  >
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2" y="3" width="12" height="10" rx="1.5" />
      <path d="M8 3v10" />
    </svg>
    <span class="label">{{ t.environment.split.beside }}</span>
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

@container (max-width: 390px) {
  .split-session .label {
    display: none;
  }
}
</style>
