<script setup lang="ts">
/** Der Laserpointer (app-whiteboards/04): ein Punkt an der Maus und eine Spur, die nach gut einer halben Sekunde fort ist. */
import { computed, onBeforeUnmount, shallowRef, useTemplateRef } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'
import type { Point } from '../../whiteboard/strokes'
import { remaining, trailParts, type TrailPoint } from '../../whiteboard/trail'

const root = useTemplateRef('root')
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const point = shallowRef<Point>()
const trail = shallowRef<TrailPoint[]>([])
const now = shallowRef(0)
let frame = 0

function tick(): void {
  now.value = performance.now()
  trail.value = remaining(trail.value, now.value)
  frame = trail.value.length > 0 ? requestAnimationFrame(tick) : 0
}

function hide(): void {
  point.value = undefined
  trail.value = []
}

/** Etwas auf der Fläche, etwa die Leiste, nicht die Fläche selbst. */
function onSurface(target: EventTarget | null): boolean {
  const surface = root.value?.parentElement
  return target !== surface && !!surface?.contains(target as Node | null)
}

/** Der Punkt folgt der Maus über App oder leerer Fläche, nicht über Titelzeile und Leiste. */
function follow(event: PointerEvent): void {
  const box = root.value?.getBoundingClientRect()
  const at = { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) }
  if (at.y < 0 || onSurface(event.target)) return hide()
  point.value = at
  if (still) return
  trail.value = [...trail.value, { ...at, at: performance.now() }]
  if (!frame) frame = requestAnimationFrame(tick)
}

/** Die Maus verlässt das Fenster oder geht in eine eingebettete Seite: Ihre Bewegungen kommen hier nicht mehr an. */
function leave(event: PointerEvent): void {
  if (!event.relatedTarget || event.relatedTarget instanceof HTMLIFrameElement) hide()
}

useDomEvent('window', 'pointermove', follow, { capture: true })
useDomEvent('window', 'pointerout', leave, { capture: true })
onBeforeUnmount(() => cancelAnimationFrame(frame))

const parts = computed(() => trailParts(trail.value, now.value))
</script>

<template>
  <svg ref="root" class="laser" aria-hidden="true">
    <line
      v-for="({ from, to, life }, index) in parts"
      :key="index"
      :x1="from.x"
      :y1="from.y"
      :x2="to.x"
      :y2="to.y"
      :stroke-width="2 + life * 6"
      :opacity="life"
    />
    <circle v-if="point" :cx="point.x" :cy="point.y" r="7" />
  </svg>
</template>

<style scoped>
.laser {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

line {
  stroke: var(--laser);
  stroke-linecap: round;
}

circle {
  fill: var(--laser);
  stroke: var(--laser-edge);
  stroke-width: 2;
}
</style>
