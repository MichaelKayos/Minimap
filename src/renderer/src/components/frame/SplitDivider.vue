<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { dividerKeyTarget, dividerShareAt } from '../../frame/divider-keys'
import { minSize, type LayoutNode } from '../../frame/layout'
import { paneElementId } from '../../frame/pane-element'
import type { DividerBox } from '../../sessions/split-view'
import { useViewPanesStore } from '../../stores/view-panes'

/**
 * Ein Teiler zwischen zwei Kindern einer Teilung (app-rahmen/38), waagerecht
 * oder senkrecht. Er verschiebt nur seine beiden Nachbarn und stoppt an der
 * Mindestgröße beider (240 × 160 px je Feld, `minSize`). Er gehört zu keinem
 * Feld: Ziehen macht keins aktiv und lässt dem aktiven die Tastatur, darum
 * verhindert `mousedown.prevent`, dass der Klick den Fokus nimmt.
 */
const props = defineProps<{ divider: DividerBox }>()
const mainViewPanes = useViewPanesStore()
const t = useMessages()
const handle = ref<HTMLElement>()
const moving = ref(false)
/** Senkrecht zwischen Spalten, waagerecht zwischen Zeilen. */
const vertical = computed(() => props.divider.direction === 'row')
const HIT = 8

const style = computed(() => {
  const { line } = props.divider
  return vertical.value
    ? { left: `${line.x - HIT / 2}px`, top: `${line.y}px`, width: `${HIT}px`, height: `${line.height}px` }
    : { left: `${line.x}px`, top: `${line.y - HIT / 2}px`, width: `${line.width}px`, height: `${HIT}px` }
})

/** Kein Kind wird kleiner als seine Mindestgröße, in Prozent der Teilung. */
const min = (node: LayoutNode): number => (minSize(node, props.divider.direction) / props.divider.size) * 100

/**
 * Bevor er sich bewegt, übernimmt die Teilung die gezeichneten Anteile: Hat ein
 * Nachbar Platz abgegeben, springt der Teiler so nicht.
 */
function takeDrawn(): void {
  mainViewPanes.takeShares(props.divider.path, props.divider.shares)
}

function moveTo(position: number): void {
  mainViewPanes.moveDivider(props.divider.path, props.divider.index, position, min)
}

function start(event: PointerEvent): void {
  // Ctrl+Klick öffnet auf dem Mac das Kontextmenü, kein Ziehen.
  if (event.button !== 0 || event.ctrlKey) return
  handle.value!.setPointerCapture(event.pointerId)
  takeDrawn()
  moving.value = true
  mainViewPanes.setDividerMoving(true)
}

function move(event: PointerEvent): void {
  if (!moving.value) return
  // Gemessen an der Anordnung, in der Richtung der Teilung.
  const canvas = handle.value!.parentElement!.getBoundingClientRect()
  const { start: from, size } = props.divider
  const area = vertical.value
    ? { left: canvas.left + from, top: canvas.top, width: size, height: canvas.height }
    : { left: canvas.left, top: canvas.top + from, width: canvas.width, height: size }
  moveTo(dividerShareAt({ x: event.clientX, y: event.clientY }, area, vertical.value))
}

function end(): void {
  if (!moving.value) return
  moving.value = false
  mainViewPanes.setDividerMoving(false)
}

function onKeydown(event: KeyboardEvent): void {
  const { position, low, high } = props.divider
  const target = dividerKeyTarget(event.key, vertical.value, position, { low, high })
  if (target === undefined) return
  takeDrawn()
  moveTo(target)
  event.preventDefault()
}

// Endet die Teilung mitten im Ziehen, kommt kein Loslassen mehr an.
onBeforeUnmount(end)
</script>

<template>
  <div
    ref="handle"
    class="divider"
    :class="{ moving, vertical, horizontal: !vertical }"
    :style="style"
    :data-divider="divider.key"
    role="separator"
    tabindex="0"
    :aria-orientation="vertical ? 'vertical' : 'horizontal'"
    :aria-label="t.environment.split.divider"
    :aria-controls="paneElementId(divider.primaryPane)"
    :aria-valuenow="Math.round(divider.position)"
    :aria-valuemin="Math.round(divider.low)"
    :aria-valuemax="Math.round(divider.high)"
    @pointerdown="start"
    @mousedown.prevent
    @pointermove="move"
    @pointerup="end"
    @pointercancel="end"
    @lostpointercapture="end"
    @keydown="onKeydown"
  ></div>
  <!-- Beim Ziehen über Vorschau und Terminal: Der Mauszeiger bleibt der Teiler. -->
  <Teleport v-if="moving" to="body">
    <div class="divider-shield" :class="{ vertical }"></div>
  </Teleport>
</template>

<style scoped>
.divider {
  position: absolute;
  z-index: 15;
  cursor: row-resize;
  touch-action: none;
}

.divider.vertical {
  cursor: col-resize;
}

/* Eine feine Linie in der Mitte, beim Überfahren, Ziehen und mit Fokus deutlicher. */
.divider::after {
  content: '';
  position: absolute;
  background: var(--line);
}

.horizontal::after {
  inset: 0;
  top: 50%;
  height: var(--divider-line, 1px);
  transform: translateY(-50%);
}

.vertical::after {
  inset: 0;
  left: 50%;
  width: var(--divider-line, 1px);
  transform: translateX(-50%);
}

.divider:hover,
.divider:focus-visible,
.moving {
  --divider-line: 2px;
}

.divider:hover::after,
.divider:focus-visible::after,
.moving::after {
  background: var(--accent);
}

.divider:focus-visible {
  outline: none;
}

.divider-shield {
  position: fixed;
  -webkit-app-region: no-drag;
  inset: 0;
  z-index: 70;
  cursor: row-resize;
}

.divider-shield.vertical {
  cursor: col-resize;
}
</style>
