<script setup lang="ts">
/**
 * Die Freihandstriche über Karten, Bildern, Rahmen und Verbindungen (whiteboard-canvas/03, Spec
 * Entscheidung 41). Die Ebene lässt jeden Zeiger durch; gezeichnet wird über `use-canvas-ink.ts`.
 * Was die laufende Radiergeste trifft, ist bis zum Loslassen nur verborgen, ein verschobener Strich nur versetzt.
 */
import { computed } from 'vue'
import type { Stroke } from '../../../../shared/whiteboard/stroke'
import type { LiveStroke, StrokeShift } from '../../composables/use-canvas-ink'
import WhiteboardStroke from '../whiteboard/WhiteboardStroke.vue'

const props = defineProps<{
  strokes: Stroke[]
  live: LiveStroke | undefined
  erased: ReadonlySet<string>
  moving: StrokeShift | undefined
  transform: string
}>()

/** Ohne die getroffenen; der verschobene Strich steht schon an seinem neuen Ort. */
const visible = computed(() => {
  const shift = props.moving
  return props.strokes
    .filter((stroke) => !props.erased.has(stroke.id))
    .map((stroke) =>
      stroke.id === shift?.id
        ? { ...stroke, points: stroke.points.map((value, i) => value + (i % 2 === 0 ? shift.dx : shift.dy)) }
        : stroke
    )
})
</script>

<template>
  <svg class="ink-layer" aria-hidden="true">
    <g :transform="transform">
      <WhiteboardStroke v-for="stroke in visible" :key="stroke.id" :stroke="stroke" />
      <WhiteboardStroke v-if="live" :stroke="{ ...live.style, tool: live.tool, points: live.points }" />
    </g>
  </svg>
</template>

<style scoped>
/* Über Knoten und Kanten, unter den Leisten (z-index 10); nimmt nie den Zeiger. */
.ink-layer {
  position: absolute;
  inset: 0;
  z-index: 6;
  width: 100%;
  height: 100%;
  overflow: hidden;
  pointer-events: none;
}
</style>
