<script setup lang="ts">
/**
 * Die Form eines Knotens als SVG hinter dem Inhalt. Füllung und Linie kommen
 * über `--node-fill` und `--node-line`, die Strichart über die Klasse des Knotens.
 */
import { computed } from 'vue'
import type { SHAPES } from '../../../../shared/canvas/model'
import { MIN_SHAPE_SIZE, shapeGeometry } from '../../canvas/shape-geometry'

const props = defineProps<{ shape: (typeof SHAPES)[number]; width: number; height: number }>()

const w = computed(() => Math.max(props.width, MIN_SHAPE_SIZE))
const h = computed(() => Math.max(props.height, MIN_SHAPE_SIZE))

const geometry = computed(() => shapeGeometry(props.shape, props.width, props.height))
</script>

<template>
  <svg class="shape" :viewBox="`0 0 ${w} ${h}`" preserveAspectRatio="none" aria-hidden="true">
    <rect v-if="geometry.kind === 'rect'" x="1" y="1" :width="w - 2" :height="h - 2" :rx="geometry.rx" />
    <ellipse v-else-if="geometry.kind === 'ellipse'" :cx="w / 2" :cy="h / 2" :rx="w / 2 - 1" :ry="h / 2 - 1" />
    <path v-else :d="geometry.d" />
  </svg>
</template>

<style scoped>
.shape {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.shape :is(rect, ellipse, path) {
  fill: var(--node-fill);
  stroke: var(--node-line);
  stroke-width: 2;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

/* Die Strichart setzt die Klasse des Knotens (`border-…`). */
:global(.border-dashed) .shape :is(rect, ellipse, path) {
  stroke-dasharray: 9 6;
}

:global(.border-dotted) .shape :is(rect, ellipse, path) {
  stroke-dasharray: 2 5;
  stroke-linecap: round;
}

:global(.border-invisible) .shape :is(rect, ellipse, path) {
  stroke: transparent;
}
</style>
