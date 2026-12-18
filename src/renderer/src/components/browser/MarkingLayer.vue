<script setup lang="ts">
/**
 * Die Markierfläche über dem eingefrorenen Bild (design-studio/13, Clickdummy C02):
 * Zeiger und Klicks landen hier, nie auf der Seite. Hover zeigt einen gestrichelten
 * Rahmen, gewählte Ziele einen Rahmen mit Nummer. Punkte rechnet `pagePoint` in
 * CSS-Pixel der Seite um, mit der Layoutgröße, die zum Bild gehört. Im
 * Bereichsmodus zieht der Zeiger einen Bereich auf, mindestens 8 × 8 CSS-Pixel
 * (design-studio/14, Clickdummy C04); die Größe steht als Zahl daneben.
 */
import { computed, onScopeDispose, shallowRef, useTemplateRef, watch } from 'vue'
import { areaFromDrag, type PageRect } from '../../../../shared/browser-marking'
import { pagePoint, surfaceRect } from '../../browser/marking'
import { useMessages } from '../../composables/use-i18n'
import { useBrowserMarkingStore } from '../../stores/browser-marking'
import { useBrowserTabsStore } from '../../stores/browser-tabs'

const marking = useBrowserMarkingStore()
const tabs = useBrowserTabsStore()
const t = useMessages()
const layer = useTemplateRef<HTMLElement>('layer')
/** Die Größe der Fläche in Pixeln der App; ändert sich mit dem Rahmen. */
const size = shallowRef({ width: 0, height: 0 })
const observer = new ResizeObserver(() => {
  const { width, height } = layer.value?.getBoundingClientRect() ?? { width: 0, height: 0 }
  size.value = { width, height }
})
watch(layer, (element, before) => {
  if (before) observer.unobserve(before)
  if (element) observer.observe(element)
})
onScopeDispose(() => observer.disconnect())

function pointOf(event: MouseEvent): { x: number; y: number } | undefined {
  const box = layer.value?.getBoundingClientRect()
  const page = marking.page
  if (!box || !page) return undefined
  size.value = { width: box.width, height: box.height }
  return pagePoint({ x: event.clientX, y: event.clientY }, box, page.viewport)
}

/** Ein Zeigerschritt je Bild: Der Hover fragt nicht öfter, als er zeichnen kann. */
let frame = 0
let latest: { x: number; y: number } | undefined
function move(event: PointerEvent): void {
  if (tabs.mode === 'area') return drag(event)
  latest = pointOf(event)
  if (frame || !latest) return
  frame = requestAnimationFrame(() => {
    frame = 0
    if (latest) void marking.hover(latest)
  })
}
onScopeDispose(() => cancelAnimationFrame(frame))

/** Ein Bereich im Entstehen: Startpunkt und Vorschau in CSS-Pixeln der Seite. */
let dragStart: { x: number; y: number } | undefined
const dragging = shallowRef<PageRect>()
function down(event: PointerEvent): void {
  if (tabs.mode !== 'area') return
  dragStart = pointOf(event)
  dragging.value = undefined
  layer.value?.setPointerCapture?.(event.pointerId)
}
function drag(event: PointerEvent): void {
  const end = pointOf(event)
  const page = marking.page
  if (!dragStart || !end || !page) return
  dragging.value = areaFromDrag(dragStart, end, page.viewport)
}
function up(event: PointerEvent): void {
  if (!dragStart) return
  drag(event)
  dragStart = undefined
  if (dragging.value) marking.setArea(dragging.value)
  dragging.value = undefined
}

function click(event: MouseEvent): void {
  if (tabs.mode !== 'elements') return
  const point = pointOf(event)
  if (point) void marking.pick(point)
}

const place = (box: PageRect) => {
  const page = marking.page
  const rect = page ? surfaceRect(box, size.value, page.viewport) : box
  return { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` }
}

const hover = computed(() => (marking.hoverBox ? place(marking.hoverBox) : undefined))
/** Der Bereich: im Ziehen, aus „Bereich eingeben“ oder der gewählte. */
const shownArea = computed(() => dragging.value ?? marking.previewArea ?? marking.area)
const areaStyle = computed(() => (shownArea.value ? place(shownArea.value) : undefined))
const boxes = computed(() =>
  marking.targets.map((target, index) => ({ key: target.backendNodeId, no: index + 1, style: place(target.box) }))
)
</script>

<template>
  <div
    v-if="marking.page && tabs.mode !== 'browse'"
    ref="layer"
    class="marking-layer"
    data-marking-layer
    :aria-label="t.browser.marking.layer"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointerleave="marking.leave()"
    @click="click"
  >
    <div v-if="hover && tabs.mode === 'elements'" class="pick-hover" :style="hover" />
    <div v-if="areaStyle && tabs.mode === 'area'" class="area-rect" :style="areaStyle" data-area-rect>
      <span class="area-size">{{ t.browser.viewport.size(shownArea!.width, shownArea!.height) }}</span>
    </div>
    <div v-for="box in boxes" :key="box.key" class="pick-box" :style="box.style">
      <span class="pick-no">{{ box.no }}</span>
    </div>
  </div>
</template>

<style scoped>
.marking-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  cursor: crosshair;
}

.pick-hover,
.pick-box,
.area-rect {
  position: absolute;
  box-sizing: border-box;
  pointer-events: none;
}

.pick-hover {
  border: 1px dashed var(--accent);
}

.pick-box {
  border: 2px solid var(--accent);
}

.area-rect {
  border: 2px solid var(--accent);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}

.area-size {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 4px;
  padding: 0 6px;
  color: var(--on-primary);
  background: var(--primary-fill);
  border-radius: var(--radius-s);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
  line-height: 18px;
  white-space: nowrap;
}

.pick-no {
  position: absolute;
  top: -10px;
  left: -10px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  box-sizing: border-box;
  color: var(--on-primary);
  background: var(--primary-fill);
  border-radius: 9px;
  font-size: var(--text-s);
  font-weight: 600;
  line-height: 18px;
  text-align: center;
}
</style>
