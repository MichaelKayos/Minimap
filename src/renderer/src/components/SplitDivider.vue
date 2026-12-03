<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { minShare } from '../split-view'
import { useTerminalsStore } from '../stores/terminals'

/**
 * Der Teiler zwischen den Hälften, nur bei echter Teilung. Zieht man ihn, ändert
 * sich das Verhältnis; wie weit er gehen darf, weiß `split-view`. Er gehört zu
 * keiner Hälfte: Ziehen macht keine aktiv und lässt der aktiven die Tastatur,
 * darum verhindert `mousedown.prevent`, dass der Klick den Fokus nimmt.
 */
const terminals = useTerminalsStore()
const handle = ref<HTMLElement>()

function start(event: PointerEvent): void {
  // Ctrl+Klick öffnet auf dem Mac das Kontextmenü, kein Ziehen.
  if (event.button !== 0 || event.ctrlKey) return
  handle.value!.setPointerCapture(event.pointerId)
  terminals.setDividerMoving(true)
}

function move(event: PointerEvent): void {
  if (!terminals.dividerMoving) return
  // Gemessen am Hauptbereich ohne Explorer.
  const area = handle.value!.parentElement!.getBoundingClientRect()
  terminals.moveDivider(((event.clientX - area.left) / area.width) * 100)
}

function end(): void {
  if (terminals.dividerMoving) terminals.setDividerMoving(false)
}

// Endet die Teilung mitten im Ziehen, kommt kein Loslassen mehr an.
onBeforeUnmount(end)
</script>

<template>
  <div
    ref="handle"
    class="divider"
    :class="{ moving: terminals.dividerMoving }"
    :style="{ left: `${terminals.shares.left}%` }"
    role="separator"
    aria-orientation="vertical"
    aria-label="Teiler zwischen den Hälften"
    :aria-valuenow="Math.round(terminals.shares.left)"
    :aria-valuemin="minShare"
    :aria-valuemax="100 - minShare"
    @pointerdown="start"
    @mousedown.prevent
    @pointermove="move"
    @pointerup="end"
    @pointercancel="end"
    @lostpointercapture="end"
  ></div>
  <!-- Beim Ziehen über Vorschau und Terminal: Der Mauszeiger bleibt der Teiler. -->
  <div v-if="terminals.dividerMoving" class="shield"></div>
</template>

<style scoped>
.divider {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 8px;
  transform: translateX(-50%);
  cursor: col-resize;
  touch-action: none;
}

/* Eine feine Linie in der Mitte, beim Überfahren und Ziehen deutlicher. */
.divider::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 1px;
  background: #3c3c3c;
}

.divider:hover::after,
.moving::after {
  width: 2px;
  margin-left: -0.5px;
  background: #4daafc;
}

.shield {
  position: fixed;
  inset: 0;
  cursor: col-resize;
}
</style>
