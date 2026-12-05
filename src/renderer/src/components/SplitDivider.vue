<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useMessages } from '../i18n'
import { minShare } from '../split-view'
import { useTerminalsStore } from '../stores/terminals'

/**
 * Der Teiler zwischen den Hälften, nur bei echter Teilung. Zieht man ihn, ändert
 * sich das Verhältnis; wie weit er gehen darf, weiß `split-view`. Er gehört zu
 * keiner Hälfte: Ziehen macht keine aktiv und lässt der aktiven die Tastatur,
 * darum verhindert `mousedown.prevent`, dass der Klick den Fokus nimmt.
 */
const terminals = useTerminalsStore()
const t = useMessages()
const handle = ref<HTMLElement>()
const stacked = matchMedia('(max-width: 560px)')
const verticalDivider = ref(!stacked.matches)
const syncOrientation = (): void => { verticalDivider.value = !stacked.matches }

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
  const share = verticalDivider.value
    ? (event.clientX - area.left) / area.width
    : (event.clientY - area.top) / area.height
  terminals.moveDivider(share * 100)
}

function end(): void {
  if (terminals.dividerMoving) terminals.setDividerMoving(false)
}

function onKeydown(event: KeyboardEvent): void {
  const [decrease, increase] = verticalDivider.value
    ? ['ArrowLeft', 'ArrowRight']
    : ['ArrowUp', 'ArrowDown']
  if (event.key === decrease) terminals.moveDivider(terminals.shares.left - 3)
  else if (event.key === increase) terminals.moveDivider(terminals.shares.left + 3)
  else if (event.key === 'Home') terminals.moveDivider(minShare)
  else if (event.key === 'End') terminals.moveDivider(100 - minShare)
  else return
  event.preventDefault()
}

onMounted(() => stacked.addEventListener('change', syncOrientation))
onBeforeUnmount(() => {
  stacked.removeEventListener('change', syncOrientation)
  // Endet die Teilung mitten im Ziehen, kommt kein Loslassen mehr an.
  end()
})
</script>

<template>
  <div
    ref="handle"
    class="divider"
    :class="{ moving: terminals.dividerMoving }"
    :style="{ '--divider-position': `${terminals.shares.left}%` }"
    role="separator"
    tabindex="0"
    :aria-orientation="verticalDivider ? 'vertical' : 'horizontal'"
    :aria-label="t.environment.split.divider"
    :aria-valuenow="Math.round(terminals.shares.left)"
    :aria-valuemin="minShare"
    :aria-valuemax="100 - minShare"
    @pointerdown="start"
    @mousedown.prevent
    @pointermove="move"
    @pointerup="end"
    @pointercancel="end"
    @lostpointercapture="end"
    @keydown="onKeydown"
  ></div>
  <!-- Beim Ziehen über Vorschau und Terminal: Der Mauszeiger bleibt der Teiler. -->
  <div v-if="terminals.dividerMoving" class="shield"></div>
</template>

<style scoped>
.divider {
  position: absolute;
  left: var(--divider-position);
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
  background: var(--line);
}

.divider:hover::after,
.moving::after {
  width: 2px;
  margin-left: -0.5px;
  background: var(--accent);
}

.shield {
  position: fixed;
  inset: 0;
  cursor: col-resize;
}

@media (max-width: 560px) {
  .divider {
    inset: var(--divider-position) 0 auto;
    width: auto;
    height: 8px;
    transform: translateY(-50%);
  }

  .divider,
  .shield { cursor: row-resize; }

  .divider::after,
  .divider:hover::after,
  .moving::after {
    inset: 50% 0 auto;
    width: auto;
    height: 1px;
    margin: 0;
  }
}
</style>
