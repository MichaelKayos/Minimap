<script setup lang="ts">
/**
 * Die Form eines Knotens als SVG hinter dem Inhalt. Füllung und Linie kommen
 * über `--node-fill` und `--node-line`, die Strichart über die Klasse des Knotens.
 */
import { computed } from 'vue'
import type { SHAPES } from '../../../../shared/canvas/model'

const props = defineProps<{ shape: (typeof SHAPES)[number]; width: number; height: number }>()

const w = computed(() => Math.max(props.width, 4))
const h = computed(() => Math.max(props.height, 4))

/** Pfad oder Linien der Form; ein Abstand von 1 hält die Linie im Bild. */
const geometry = computed(() => {
  const W = w.value
  const H = h.value
  switch (props.shape) {
    case 'pill':
      return { kind: 'rect' as const, rx: H / 2 }
    case 'diamond':
      return { kind: 'path' as const, d: `M ${W / 2} 1 L ${W - 1} ${H / 2} L ${W / 2} ${H - 1} L 1 ${H / 2} Z` }
    case 'parallelogram': {
      const s = Math.min(W * 0.2, 40)
      return { kind: 'path' as const, d: `M ${s} 1 L ${W - 1} 1 L ${W - s} ${H - 1} L 1 ${H - 1} Z` }
    }
    case 'circle':
      return { kind: 'ellipse' as const }
    case 'predefined-process': {
      const x = Math.min(14, W * 0.1)
      return { kind: 'path' as const, d: `M 1 1 H ${W - 1} V ${H - 1} H 1 Z M ${x} 1 V ${H - 1} M ${W - x} 1 V ${H - 1}` }
    }
    case 'document': {
      const r = Math.min(16, H * 0.15)
      return {
        kind: 'path' as const,
        d: `M 1 1 H ${W - 1} V ${H - r} Q ${W * 0.75} ${H} ${W / 2} ${H - r} T 1 ${H - r} Z`
      }
    }
    case 'database': {
      const ry = Math.min(14, H * 0.12)
      const rx = W / 2 - 1
      return {
        kind: 'path' as const,
        d: `M 1 ${ry} A ${rx} ${ry} 0 0 1 ${W - 1} ${ry} V ${H - ry} A ${rx} ${ry} 0 0 1 1 ${H - ry} Z M 1 ${ry} A ${rx} ${ry} 0 0 0 ${W - 1} ${ry}`
      }
    }
    default:
      return { kind: 'rect' as const, rx: 8 }
  }
})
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
