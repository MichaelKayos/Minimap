<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { DEFAULT_WIDTH, MIN_WIDTH, maxWidthFor, stepWidth } from '../../frame/sidebar-width'
import { useSidebarStore } from '../../stores/sidebar'

/**
 * Der Griff zwischen Seitenleiste und Arbeitsbereich: ziehen, mit Pfeiltasten verstellen
 * (Umschalt: große Schritte, Pos1/Ende: Grenzen, Enter: Voreinstellung) oder per
 * Doppelklick zurücksetzen. Er sitzt am inneren Rand des Elternelements, das
 * `position: relative` haben muss, und ragt 5 px in den Hauptbereich.
 * Wie `SplitDivider` nimmt er beim Klicken keinen Fokus weg.
 */
const props = defineProps<{
  label: string
  title: string
  right?: boolean
  /** Die Breite als Satz für Screenreader, etwa „252 Pixel“. */
  valueText: (px: number) => string
}>()

const sidebar = useSidebarStore()
const panel = computed(() => (props.right ? sidebar.right : sidebar))
const handle = ref<HTMLElement>()
const dragging = ref(false)
let startX = 0
let startWidth = 0
let moved = false

const max = computed(() => (props.right ? sidebar.rightMax : maxWidthFor(sidebar.windowWidth)))
const min = MIN_WIDTH
const controls = computed(() => (props.right ? 'environment-right-sidebar' : 'environment-explorer'))

function start(event: PointerEvent): void {
  if (event.button !== 0 || !event.isPrimary) return
  handle.value!.setPointerCapture(event.pointerId)
  startX = event.clientX
  startWidth = panel.value.shown
  moved = false
  dragging.value = true
}

const widthAt = (event: PointerEvent): number =>
  Math.min(max.value, Math.max(min, startWidth + (event.clientX - startX) * (props.right ? -1 : 1)))

function move(event: PointerEvent): void {
  if (!dragging.value || (!moved && event.clientX === startX)) return
  moved = true
  panel.value.preview(widthAt(event))
}

function end(event?: PointerEvent): void {
  if (!dragging.value) return
  dragging.value = false
  // Ein abgebrochenes Ziehen (`pointercancel`, Verlust des Zeigers) merkt, was zuletzt zu sehen war.
  // Ein Klick ohne Bewegung speichert nichts: sonst würde die nur begrenzt gezeigte Breite zur gespeicherten.
  if (!moved) return
  panel.value.save(event?.type === 'pointerup' ? widthAt(event) : panel.value.width)
}

function onKeydown(event: KeyboardEvent): void {
  const next = stepWidth(panel.value.shown, event.key, event.shiftKey, sidebar.windowWidth, {
    side: props.right ? 'right' : 'left',
    max: max.value,
    min: min,
    reset: DEFAULT_WIDTH
  })
  if (next === undefined) return
  event.preventDefault()
  if (event.key === 'Enter') panel.value.save(next)
  else panel.value.saveSoon(next)
}

const reset = (): void => panel.value.save(DEFAULT_WIDTH)

// Endet das Ziehen, weil die Seitenleiste verschwindet, kommt kein Loslassen mehr an.
onBeforeUnmount(() => end())
</script>

<template>
  <div
    ref="handle"
    class="resizer"
    :class="{ dragging, right }"
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    :aria-controls="controls"
    :aria-label="label"
    :title="title"
    :aria-valuenow="panel.shown"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuetext="valueText(panel.shown)"
    @pointerdown="start"
    @mousedown.prevent
    @pointermove="move"
    @pointerup="end"
    @pointercancel="end"
    @lostpointercapture="end"
    @keydown="onKeydown"
    @dblclick="reset"
  ></div>
  <!-- Beim Ziehen über Terminal und Vorschau: Der Mauszeiger bleibt der Griff. -->
  <div v-if="dragging" class="shield"></div>
</template>

<style scoped>
.resizer {
  position: absolute;
  top: 0;
  bottom: 0;
  right: -5px;
  width: 8px;
  cursor: col-resize;
  touch-action: none;
  /* Der Griff liegt über dem Rand des Hauptbereichs. */
  z-index: 2;
}

.resizer.right {
  right: auto;
  left: -5px;
  transform: scaleX(-1);
}

/*
 * Die Linie liegt auf dem Rand der Seitenleiste (3 px vom linken Rand des Griffs).
 * Ruhend ist sie unsichtbar: Zum Arbeitsbereich trennt der Tonwechsel (app-rahmen/31).
 */
.resizer::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 4px;
  width: 1px;
  background: transparent;
  /* Erst nach einer kurzen Pause: Zufälliges Überfahren soll nicht aufblitzen. */
  transition: background-color 120ms ease-out 150ms;
}

.resizer:hover::before {
  background: var(--line-accent);
}

.resizer.dragging::before,
.resizer:focus-visible::before {
  background: var(--accent);
  transition: none;
}

/* Der Fokus zeigt die Linie; ein Rahmen um den schmalen Griff wäre kaum zu sehen. */
.resizer:focus-visible {
  outline: none;
}

.resizer:focus-visible::before,
.resizer.dragging::before {
  width: 2px;
  left: 3px;
}

.shield {
  position: fixed;
  -webkit-app-region: no-drag;
  inset: 0;
  z-index: 1000;
  cursor: col-resize;
  user-select: none;
}

@media (prefers-reduced-motion: reduce) {
  .resizer::before {
    transition: none;
  }
}

@media (forced-colors: active) {
  .resizer::before {
    background: CanvasText;
  }
  .resizer:hover::before,
  .resizer.dragging::before,
  .resizer:focus-visible::before {
    background: Highlight;
  }
}
</style>
